import { useMemo } from 'react';
import type { GameColor, GameRecord, StatBlock } from '../types';
import { useNow } from '../hooks/useNow';
import { formatDuration, formatPoints, formatSigned, formatTime, plural } from '../utils/format';
import { computeSessions, currentSession, sessionsToday } from '../utils/sessions';
import { computeStats } from '../utils/stats';
import { GameSquare } from './GameSquare';

interface SessionSheetProps {
  games: GameRecord[];
  today: StatBlock;
  gapMinutes: number;
  onGapChange: (minutes: number) => void;
  isPlaying: boolean;
  /** Colour in the game in progress, when Lichess has told us. */
  liveColor: GameColor | null;
  loading: boolean;
}

export const GAP_CHOICES = [15, 30, 60, 120];

function dayLabel(ts: number) {
  const day = new Date(ts).toDateString();
  if (day === new Date().toDateString()) return 'today';
  if (day === new Date(Date.now() - 86_400_000).toDateString()) return 'yesterday';
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function wld(s: StatBlock) {
  return `${plural(s.wins, 'win')}, ${plural(s.losses, 'loss', 'losses')}, ${plural(s.draws, 'draw')}`;
}

export function SessionSheet({ games, today, gapMinutes, onGapChange, isPlaying, liveColor, loading }: SessionSheetProps) {
  const now = useNow(1000);
  const gapMs = gapMinutes * 60_000;

  const { session, stats, count } = useMemo(() => {
    const sessions = computeSessions(games, gapMs);
    const current = currentSession(sessions);
    return {
      session: current,
      stats: current ? computeStats(current.games) : null,
      count: sessionsToday(sessions),
    };
  }, [games, gapMs]);

  // Still going if they are in a game, or the last one ended within the gap.
  const live = session ? isPlaying || now - session.end <= gapMs : false;

  return (
    <section className="block session" id="session" aria-labelledby="h-session">
      <h2 className="block__title" id="h-session">
        {live || !session ? 'This session' : 'Last session'}
      </h2>

      {!session || !stats ? (
        <p className="note">
          {loading
            ? 'Fetching the last 300 games. Lichess sends them slowly, so a busy player can take 15 seconds.'
            : 'No recent games to build a session from.'}
        </p>
      ) : (
        <>
          <p className="score">
            <span className="score__points">{formatPoints(stats.wins, stats.draws)}</span>
            <span className="score__of">out of {stats.total}</span>
          </p>

          <ol className="sheet" aria-label="Games this session, oldest first">
            {session.games.map((g) => (
              <li key={g.id}>
                <GameSquare game={g} />
              </li>
            ))}
            {live && isPlaying && (
              <li>
                <span className={`game game--live square square--${liveColor === 'black' ? 'dark' : liveColor === 'white' ? 'light' : 'vacant'}`}>
                  <i className="flag" aria-hidden="true" />
                  <span className="visually-hidden">Game in progress</span>
                </span>
              </li>
            )}
          </ol>

          <dl className="facts">
            <div>
              <dt>Result</dt>
              <dd>{wld(stats)}</dd>
            </div>
            <div>
              <dt>Rating</dt>
              <dd>{stats.eloChange === null ? 'No rated games' : formatSigned(stats.eloChange)}</dd>
            </div>
            <div>
              <dt>{live ? 'Playing for' : 'Lasted'}</dt>
              <dd>
                {formatDuration((live ? Math.max(session.end, now) : session.end) - session.start)}, from{' '}
                {dayLabel(session.start)} at {formatTime(session.start)}
              </dd>
            </div>
            <div>
              <dt>All of today</dt>
              <dd>
                {today.total === 0
                  ? 'No games yet'
                  : `${formatPoints(today.wins, today.draws)} out of ${today.total} in ${plural(count, 'session')}${
                      today.eloChange === null ? '' : `, ${formatSigned(today.eloChange)} rating`
                    }`}
              </dd>
            </div>
          </dl>

          <label className="inline-select">
            A break of
            <select value={gapMinutes} onChange={(e) => onGapChange(Number(e.target.value))}>
              {GAP_CHOICES.map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
            starts a new session.
          </label>
        </>
      )}
    </section>
  );
}
