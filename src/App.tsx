import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { fetchLiveGameSummary, isValidUsername, validateUser, type LiveGameSummary } from './api/lichess';
import { buildSample } from './data/sample';
import { useGames } from './hooks/useGames';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useNotifications } from './hooks/useNotifications';
import { useProfile } from './hooks/useProfile';
import { useRatingHistory } from './hooks/useRatingHistory';
import { useRoster } from './hooks/useRoster';
import { useStatus } from './hooks/useStatus';
import { useTheme } from './hooks/useTheme';
import { useTv } from './hooks/useTv';
import { getTheme, migrateBackground } from './theme/themes';
import { formatClock } from './utils/format';
import { computeSessions, currentSession } from './utils/sessions';
import { computeStats, filterLastWeek, filterToday } from './utils/stats';
import { computeTilt } from './utils/tilt';

import { GamesBoard } from './components/GamesBoard';
import { Hall } from './components/Hall';
import { InstallButton } from './components/InstallButton';
import { OpeningsCard } from './components/OpeningsCard';
import { RecordPanel } from './components/RecordPanel';
import { Roster } from './components/Roster';
import { SearchBar } from './components/SearchBar';
import { Seat } from './components/Seat';
import { SessionSheet } from './components/SessionSheet';
import { SettingsDialog } from './components/SettingsDialog';
import { SiteFooter } from './components/SiteFooter';
import { Sky, type Mood } from './components/Sky';
import { TiltMeter } from './components/TiltMeter';
import { TrendCard } from './components/TrendCard';

const MAX_RECENT = 8;
const BASE_TITLE = document.title;

const SECTIONS = [
  ['session', 'Session'],
  ['tilt', 'Tilt'],
  ['rating', 'Rating'],
  ['record', 'Record'],
  ['openings', 'Openings'],
  ['games', 'Games'],
];

/** What the address asks for: a player, the example, or nothing in particular. */
function readAddress() {
  const params = new URLSearchParams(window.location.search);
  return { user: params.get('user')?.trim() || null, example: params.has('example') };
}

export default function App() {
  const { themeId, setThemeId } = useTheme();

  const [recent, setRecent] = useLocalStorage<string[]>('lfw.recentUsernames', []);
  const [watched, setWatched] = useLocalStorage<string | null>('lfw.selectedUsername', null);
  const [sessionGapMin, setSessionGapMin] = useLocalStorage<number>('lfw.sessionGap', 30);
  const [backgroundId, setBackgroundId] = useLocalStorage<string>('lfw.background', 'plain', migrateBackground);
  const [customBackground, setCustomBackground] = useLocalStorage<string | null>('lfw.customBackground', null);
  const [soundEnabled, setSoundEnabled] = useLocalStorage<boolean>('lfw.sound', false);

  const [example, setExample] = useState(() => readAddress().example);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  // The example never asks Lichess for anything.
  const target = example ? null : watched;
  const inHall = !example && !watched;
  const sample = useMemo(() => (example ? buildSample() : null), [example]);

  // Bumped to force a games refetch when a game starts or ends.
  const [refreshKey, setRefreshKey] = useState(0);

  const tv = useTv(inHall);
  const rosterStatuses = useRoster(recent, inHall);
  const live = useStatus(target, recent);
  const gamesState = useGames(target, refreshKey);
  const profileState = useProfile(target);
  const historyState = useRatingHistory(target);
  const notifications = useNotifications(live.status, soundEnabled);
  const liveSummary = useLiveSummary(live.status?.playing ? live.status.playingId : null);

  const status = sample ? sample.status : live.status;
  const games = sample ? sample.games : gamesState.games;
  const perfs = (sample ? sample.profile : profileState.profile)?.perfs ?? {};
  const history = sample ? sample.history : historyState.history;

  useEffect(() => {
    const root = document.documentElement;
    const photo = backgroundId === 'custom' && customBackground;
    root.dataset.background = photo ? 'photo' : 'plain';
    if (photo) root.style.setProperty('--photo', `url("${customBackground}")`);
    else root.style.removeProperty('--photo');
  }, [backgroundId, customBackground]);

  // Refetch games whenever a game starts or ends so the lists stay current.
  // (Skips the first run: useGames already loads on mount.)
  const detectedAt = live.gameDetectedAt;
  const seenDetectedAt = useRef(false);
  useEffect(() => {
    if (!seenDetectedAt.current) {
      seenDetectedAt.current = true;
      return;
    }
    setRefreshKey((k) => k + 1);
  }, [detectedAt]);

  /** Change the view, cross-fade to it, and add a history entry. */
  const go = useCallback(
    (user: string | null, options: { example?: boolean } = {}) => {
      const apply = () => {
        setSearchError(null);
        setExample(!!options.example);
        setWatched(user);
        const url = new URL(window.location.href);
        url.hash = '';
        url.searchParams.delete('user');
        url.searchParams.delete('example');
        if (user) url.searchParams.set('user', user);
        if (options.example) url.searchParams.set('example', '');
        if (url.href !== window.location.href) window.history.pushState(null, '', url);
        window.scrollTo(0, 0);
      };
      const doc = document as Document & { startViewTransition?: (run: () => void) => unknown };
      if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        apply();
        return;
      }
      doc.startViewTransition(() => flushSync(apply));
    },
    [setWatched],
  );

  const addRecent = useCallback(
    (name: string) => {
      setRecent((prev) =>
        [name, ...prev.filter((u) => u.toLowerCase() !== name.toLowerCase())].slice(0, MAX_RECENT),
      );
    },
    [setRecent],
  );

  /** For names Lichess itself gave us, or that were checked before. */
  const watchKnown = useCallback(
    (name: string) => {
      addRecent(name);
      go(name);
    },
    [addRecent, go],
  );

  const watchTyped = useCallback(
    async (name: string) => {
      setSearchError(null);
      if (!isValidUsername(name)) {
        setSearchError('Lichess names are 2 to 30 letters, numbers, underscores or hyphens.');
        return;
      }
      setSearchLoading(true);
      try {
        const canonical = await validateUser(name);
        if (canonical) watchKnown(canonical);
        else setSearchError(`Nobody on Lichess is called "${name}". Check the spelling.`);
      } catch (e) {
        setSearchError(e instanceof Error ? e.message : 'Something went wrong.');
      } finally {
        setSearchLoading(false);
      }
    },
    [watchKnown],
  );

  // On first load a "?user=" address takes priority over the saved player.
  // Without one, the saved player is put into the address so it can be shared.
  const bootstrapped = useRef(false);
  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    const { user } = readAddress();
    if (example) return;
    if (user && user.toLowerCase() !== watched?.toLowerCase()) {
      watchTyped(user);
    } else if (watched && !user) {
      const url = new URL(window.location.href);
      url.searchParams.set('user', watched);
      window.history.replaceState(null, '', url);
    }
  }, [example, watchTyped, watched]);

  // The browser's back and forward buttons move between the hall and the players.
  useEffect(() => {
    const onPop = () => {
      const next = readAddress();
      setExample(next.example);
      setWatched(next.example ? null : next.user);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [setWatched]);

  // Reflect live status in the browser tab title.
  useEffect(() => {
    if (example) {
      document.title = 'Example with sample data | Lichess Friend Watcher';
      return;
    }
    const s = live.status;
    if (!watched || !s) {
      document.title = BASE_TITLE;
      return;
    }
    const state = s.playing ? 'playing' : s.online ? 'online' : 'offline';
    document.title = `${s.name} ${state} | Lichess Friend Watcher`;
  }, [example, watched, live.status]);

  const removeRecent = useCallback(
    (name: string) => setRecent((prev) => prev.filter((u) => u.toLowerCase() !== name.toLowerCase())),
    [setRecent],
  );

  const refresh = () => {
    live.refresh();
    gamesState.refresh();
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied('Link copied');
    } catch {
      setCopied('Copy it from the address bar');
    }
    window.setTimeout(() => setCopied(null), 1800);
  };

  const todayGames = useMemo(() => filterToday(games), [games]);
  const weekGames = useMemo(() => filterLastWeek(games), [games]);
  const sessionGames = useMemo(
    () =>
      [...(currentSession(computeSessions(games, sessionGapMin * 60_000))?.games ?? [])].sort(
        (a, b) => b.endTime - a.endTime,
      ),
    [games, sessionGapMin],
  );
  const today = useMemo(() => computeStats(todayGames), [todayGames]);
  const isPlaying = status?.playing ?? false;

  // The light behind the page is the answer to the question the app is for.
  const theme = getTheme(themeId);
  const heat = useMemo(() => computeTilt(games, sessionGapMin)?.score ?? 0, [games, sessionGapMin]);
  const mood: Mood = inHall || !status ? 'idle' : status.playing ? (heat >= 56 ? 'tilting' : 'playing') : status.online ? 'online' : 'offline';

  const search = <SearchBar onSubmit={watchTyped} loading={searchLoading} error={searchError} compact={!inHall} />;
  const roster = (
    <Roster
      users={recent}
      active={watched}
      statuses={inHall ? rosterStatuses : [...live.others, ...(live.status ? [live.status] : [])]}
      onSelect={(name) => watchKnown(name)}
      onRemove={removeRecent}
    />
  );
  const tools = (
    <>
      <button className="link" onClick={() => setSettingsOpen(true)}>
        Settings
      </button>
      <InstallButton />
    </>
  );

  const { permission, requestPermission } = notifications;
  const alert = sample ? (
    <p>Sample data. This player and every number below are made up.</p>
  ) : live.unknown ? null : permission === 'granted' ? (
    <p>You get an alert when the next game starts.</p>
  ) : permission === 'default' ? (
    <button className="btn" onClick={requestPermission}>
      Tell me when they play
    </button>
  ) : null;

  return (
    <>
      {backgroundId !== 'custom' && <Sky mood={mood} glow={theme.glow} ground={theme.ground} day={theme.scheme === 'light'} />}
      {inHall ? (
        <Hall
          tv={tv}
          search={search}
          roster={roster}
          tools={tools}
          onSelect={watchKnown}
          onExample={() => go(null, { example: true })}
        />
      ) : (
        <>
          <header className="bar">
            <h1 className="bar__brand brand">
              <button onClick={() => go(null)} title="Back to all games">
                Lichess Friend Watcher
              </button>
            </h1>
            {search}
            <div className="bar__tools">
              <button className="link" onClick={() => go(null)}>
                All games
              </button>
              {tools}
            </div>
          </header>
          <main className="table-view">
            {recent.some((name) => name.toLowerCase() !== watched?.toLowerCase()) && !example && roster}
            <Seat
              username={sample ? sample.status.name : (watched as string)}
              status={status}
              unknown={!sample && live.unknown}
              error={sample ? null : live.error}
              summary={sample ? sample.summary : liveSummary}
              gameDetectedAt={sample ? sample.gameDetectedAt : live.gameDetectedAt}
              games={games}
              gamesLoading={gamesState.loading}
              alert={alert}
            />

            <div className="under">
              <nav className="under__nav" aria-label="On this page">
                {SECTIONS.map(([id, label]) => (
                  <a key={id} href={`#${id}`}>
                    {label}
                  </a>
                ))}
              </nav>
              {sample ? (
                <p className="under__state">Example with sample data</p>
              ) : (
                <div className="under__state">
                  <p role={live.error ? 'alert' : undefined}>
                    {live.error
                      ? `${live.error}${live.lastChecked ? ` Showing the ${formatClock(live.lastChecked)} check.` : ''}`
                      : live.lastChecked
                        ? `Checked ${formatClock(live.lastChecked)}, again every 7 seconds`
                        : 'Checking'}
                  </p>
                  <button className="link" onClick={refresh}>
                    Refresh
                  </button>
                  <button className="link" onClick={share}>
                    <span aria-live="polite">{copied ?? 'Copy link'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="split">
              <SessionSheet
                games={games}
                today={today}
                gapMinutes={sessionGapMin}
                onGapChange={setSessionGapMin}
                isPlaying={isPlaying}
                loading={gamesState.loading}
              />
              <TiltMeter games={games} gapMinutes={sessionGapMin} loading={gamesState.loading} />
            </div>
            <TrendCard
              games={games}
              history={history}
              perfs={perfs}
              loading={historyState.loading || profileState.loading}
              error={sample ? null : historyState.error}
            />
            <RecordPanel
              recent={games}
              today={todayGames}
              week={weekGames}
              session={sessionGames}
              perfs={perfs}
              loading={gamesState.loading}
            />
            <OpeningsCard games={games} loading={gamesState.loading} />
            <GamesBoard games={games} loading={gamesState.loading} error={sample ? null : gamesState.error} />
          </main>
        </>
      )}
      <SiteFooter />
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        watched={watched}
        notifications={notifications}
        soundEnabled={soundEnabled}
        onSoundChange={setSoundEnabled}
        gapMinutes={sessionGapMin}
        onGapChange={setSessionGapMin}
        themeId={themeId}
        onThemeChange={setThemeId}
        backgroundId={backgroundId}
        onBackgroundChange={setBackgroundId}
        customBackground={customBackground}
        onCustomBackground={setCustomBackground}
      />
    </>
  );
}

/** Names, ratings and time control of the game in progress. Never the moves. */
function useLiveSummary(gameId: string | null): LiveGameSummary | null {
  const [summary, setSummary] = useState<LiveGameSummary | null>(null);
  useEffect(() => {
    setSummary(null);
    if (!gameId) return;
    let cancelled = false;
    fetchLiveGameSummary(gameId)
      .then((next) => !cancelled && setSummary(next))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [gameId]);
  return summary;
}
