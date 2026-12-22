import type { GameRecord, Profile, RatingHistorySeries, TvFeedGame, TvFeedPlayer, TvGame, UserStatus } from '../types';
import { formatTimeControl, parseGame } from '../utils/games';
import { speedLabel } from '../utils/speeds';

const BASE = 'https://lichess.org';

/** Error type that carries an HTTP-ish status for friendlier messages. */
export class LichessError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'LichessError';
    this.status = status;
  }
}

/** Lichess asks clients to wait a full minute after a 429. */
const RATE_LIMIT_BACKOFF_MS = 60_000;
/** No request leaves the app before this time, whichever part of it asks. */
let pausedUntil = 0;

function rateLimited(): LichessError {
  const at = new Date(pausedUntil).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return new LichessError(`Lichess asked for a pause, so the next check waits until ${at} at the earliest.`, 429);
}

/** Whether requests are on hold because of a 429. */
export function isPaused(): boolean {
  return Date.now() < pausedUntil;
}

/** fetch() that turns network failures and 429 answers into a readable LichessError. */
async function request(url: string, init?: RequestInit): Promise<Response> {
  if (isPaused()) throw rateLimited();
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new LichessError('Lichess is out of reach. Check your connection and try again.');
  }
  if (res.status === 429) {
    pausedUntil = Date.now() + RATE_LIMIT_BACKOFF_MS;
    throw rateLimited();
  }
  return res;
}

/** Lichess usernames: 2 to 30 letters, digits, underscores or hyphens. */
export function isValidUsername(username: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/.test(username);
}

export interface LiveGamePlayer {
  name: string;
  rating: number | null;
}

export interface LiveGameSummary {
  id: string;
  white: LiveGamePlayer;
  black: LiveGamePlayer;
  /** "Blitz 3+0, rated". Metadata only; moves are never requested. */
  kind: string;
}

/** The last profile answer, so checking a name and then opening it is one request. */
let lastProfile: { at: number; profile: Profile } | null = null;

/** Fetch the parts of a user's profile this app uses. null when nobody has the name. */
export async function fetchProfile(username: string): Promise<Profile | null> {
  if (
    lastProfile &&
    Date.now() - lastProfile.at < 30_000 &&
    lastProfile.profile.username.toLowerCase() === username.toLowerCase()
  ) {
    return lastProfile.profile;
  }
  const res = await request(`${BASE}/api/user/${encodeURIComponent(username)}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new LichessError(`Lichess answered with an error (${res.status}).`, res.status);
  }
  const data = await res.json();
  const profile = {
    username: data?.username ?? username,
    perfs: (data?.perfs ?? {}) as Profile['perfs'],
  };
  lastProfile = { at: Date.now(), profile };
  return profile;
}

/** The name as Lichess spells it, or null when nobody has it. */
export async function validateUser(username: string): Promise<string | null> {
  return (await fetchProfile(username))?.username ?? null;
}

function historySpeedName(name: string) {
  const key = name.toLowerCase().replace(/\s+/g, '');
  if (key === 'ultrabullet') return 'ultraBullet';
  return key;
}

/** Fetch Lichess rating-history points for real chart data. */
export async function fetchRatingHistory(username: string): Promise<RatingHistorySeries[]> {
  const res = await request(`${BASE}/api/user/${encodeURIComponent(username)}/rating-history`);
  if (!res.ok) {
    throw new LichessError(`Lichess answered with an error (${res.status}).`, res.status);
  }

  const data = await res.json();
  if (!Array.isArray(data)) return [];

  return data
    .map((series: any) => {
      const name = String(series?.name ?? '');
      const points = Array.isArray(series?.points)
        ? series.points
            .map((point: unknown) => {
              if (!Array.isArray(point) || point.length < 4) return null;
              const [year, month, day, rating] = point;
              if (
                typeof year !== 'number' ||
                typeof month !== 'number' ||
                typeof day !== 'number' ||
                typeof rating !== 'number'
              ) {
                return null;
              }
              return {
                date: new Date(year, month, day).getTime(),
                rating,
              };
            })
            .filter(Boolean)
        : [];

      return {
        speed: historySpeedName(name),
        name,
        points,
      } as RatingHistorySeries;
    })
    .filter((series) => series.name && series.points.length > 0);
}

/** Fetch the live status of up to 100 users in one request. */
export async function fetchStatuses(usernames: string[]): Promise<UserStatus[]> {
  const ids = usernames.slice(0, 100).map(encodeURIComponent).join(',');
  const res = await request(`${BASE}/api/users/status?ids=${ids}&withGameIds=true`);
  if (!res.ok) {
    throw new LichessError(`Lichess answered with an error (${res.status}).`, res.status);
  }
  const data = await res.json();
  if (!Array.isArray(data)) return [];
  return data
    .filter((entry) => entry?.id && entry?.name)
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      online: !!entry.online,
      playing: !!entry.playing,
      playingId: entry.playingId ?? null,
    }));
}

/** Channels in the order they hang on the wall, with the label each one gets. */
const CHANNELS: [string, string][] = [
  ['best', 'Top rated'],
  ['blitz', 'Blitz'],
  ['bullet', 'Bullet'],
  ['rapid', 'Rapid'],
  ['classical', 'Classical'],
  ['ultraBullet', 'UltraBullet'],
  ['chess960', 'Chess960'],
  ['crazyhouse', 'Crazyhouse'],
  ['kingOfTheHill', 'King of the Hill'],
  ['threeCheck', 'Three-check'],
  ['antichess', 'Antichess'],
  ['atomic', 'Atomic'],
  ['horde', 'Horde'],
  ['racingKings', 'Racing Kings'],
  ['computer', 'Against a computer'],
  ['bot', 'Bots'],
];

/** The featured game of every Lichess TV channel. One request, no positions. */
export async function fetchTvGames(): Promise<TvGame[]> {
  const res = await request(`${BASE}/api/tv/channels`);
  if (!res.ok) {
    throw new LichessError(`Lichess answered with an error (${res.status}).`, res.status);
  }
  const data = await res.json();
  const games: TvGame[] = [];
  for (const [key, label] of CHANNELS) {
    const entry = data?.[key];
    if (!entry?.gameId || !entry?.user?.name) continue;
    // "Top rated" is usually also the top blitz or bullet game: one square is enough.
    const twin = games.find((g) => g.gameId === entry.gameId);
    if (twin) {
      twin.channel = `${twin.channel}, ${label.toLowerCase()}`;
      continue;
    }
    games.push({
      channel: label,
      gameId: entry.gameId,
      name: entry.user.name,
      title: entry.user.title ?? null,
      rating: typeof entry.rating === 'number' ? entry.rating : null,
      color: entry.color === 'black' ? 'black' : 'white',
    });
  }
  return games;
}

function playerName(player: any) {
  return player?.user?.name ?? (typeof player?.aiLevel === 'number' ? `Stockfish ${player.aiLevel}` : 'Anonymous');
}

function playerRating(player: any) {
  return typeof player?.rating === 'number' ? player.rating : null;
}

function gameKind(raw: any) {
  const speed = typeof raw?.speed === 'string' ? speedLabel(raw.speed) : '';
  const control = raw?.clock ? formatTimeControl(raw) : '';
  const parts = [speed, control].filter(Boolean).join(' ');
  return [parts, raw?.rated ? 'rated' : 'casual'].filter(Boolean).join(', ');
}

/** Fetch just enough current-game metadata to show the matchup. */
export async function fetchLiveGameSummary(gameId: string): Promise<LiveGameSummary | null> {
  const params = new URLSearchParams({
    moves: 'false',
    pgnInJson: 'false',
    clocks: 'false',
    evals: 'false',
    opening: 'false',
  });
  const res = await request(`${BASE}/game/export/${encodeURIComponent(gameId)}?${params}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const raw = await res.json();
  return {
    id: raw.id ?? gameId,
    white: {
      name: playerName(raw?.players?.white),
      rating: playerRating(raw?.players?.white),
    },
    black: {
      name: playerName(raw?.players?.black),
      rating: playerRating(raw?.players?.black),
    },
    kind: gameKind(raw),
  };
}

/** Fetch recent finished games for a user via the NDJSON export endpoint. */
export async function fetchRecentGames(
  username: string,
  max = 100,
): Promise<GameRecord[]> {
  const params = new URLSearchParams({
    max: String(max),
    moves: 'false',
    pgnInJson: 'false',
    clocks: 'false',
    evals: 'false',
    opening: 'true',
    sort: 'dateDesc',
  });
  const res = await request(`${BASE}/api/games/user/${encodeURIComponent(username)}?${params}`, {
    headers: { Accept: 'application/x-ndjson' },
  });
  if (!res.ok) {
    throw new LichessError(`Lichess answered with an error (${res.status}).`, res.status);
  }

  const text = await res.text();
  const games: GameRecord[] = [];
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let raw: unknown;
    try {
      raw = JSON.parse(trimmed);
    } catch {
      continue;
    }
    const record = parseGame(raw, username);
    if (record) games.push(record);
  }
  return games;
}

type FeedUpdate = (was: TvFeedGame | null) => TvFeedGame | null;

function readFeedLine(line: string): FeedUpdate | null {
  const { t, d } = JSON.parse(line);
  const at = Date.now();
  if (t === 'featured') {
    const player = (color: string): TvFeedPlayer => {
      const p = d.players?.find((x: { color: string }) => x.color === color);
      return { name: p?.user?.name ?? 'Anonymous', title: p?.user?.title ?? null, rating: p?.rating ?? null, seconds: p?.seconds ?? 0 };
    };
    const game: TvFeedGame = {
      id: d.id,
      orientation: d.orientation === 'black' ? 'black' : 'white',
      white: player('white'),
      black: player('black'),
      fen: d.fen,
      lastMove: null,
      at,
    };
    return () => game;
  }
  if (t === 'fen') {
    return (was) =>
      was && {
        ...was,
        fen: d.fen,
        lastMove: d.lm ?? null,
        white: { ...was.white, seconds: d.wc ?? was.white.seconds },
        black: { ...was.black, seconds: d.bc ?? was.black.seconds },
        at,
      };
  }
  return null;
}

/** Follows the main Lichess TV game. Resolves when Lichess closes the stream. */
export async function streamTvFeed(signal: AbortSignal, onUpdate: (update: FeedUpdate) => void): Promise<void> {
  const res = await request(`${BASE}/api/tv/feed`, { signal });
  if (!res.ok || !res.body) throw new LichessError(`Lichess answered with an error (${res.status}).`, res.status);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (rest + value).split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const update = readFeedLine(line);
      if (update) onUpdate(update);
    }
  }
}
