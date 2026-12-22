// Made-up data behind "See an example". Everything here is generated, labelled
// as a sample on screen, and never touches the network.

import type { LiveGameSummary } from '../api/lichess';
import type { GameRecord, GameResult, Profile, RatingHistorySeries, UserStatus } from '../types';

export const SAMPLE_NAME = 'sample_player';

export interface Sample {
  status: UserStatus;
  summary: LiveGameSummary;
  games: GameRecord[];
  profile: Profile;
  history: RatingHistorySeries[];
  gameDetectedAt: number;
}

/** Small seeded generator, so the example is the same on every visit. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Name, how often it comes up, chance of a win. */
const OPENINGS: [string, number, number][] = [
  ['Sicilian Defense: Najdorf Variation', 20, 0.56],
  ["King's Indian Defense", 16, 0.47],
  ['Italian Game: Giuoco Piano', 15, 0.6],
  ['Caro-Kann Defense: Advance Variation', 11, 0.36],
  ['French Defense: Winawer Variation', 9, 0.44],
  ["Queen's Gambit Declined", 9, 0.52],
  ['Ruy Lopez: Berlin Defense', 7, 0.4],
  ['English Opening', 6, 0.66],
  ['Scandinavian Defense', 4, 0.58],
  ['Dutch Defense: Leningrad Variation', 4, 0.36],
];

const SPEEDS: [string, string, number, number][] = [
  ['blitz', '3+0', 3, 0.62],
  ['blitz', '5+3', 7, 0.82],
  ['bullet', '1+0', 2, 0.95],
  ['rapid', '10+0', 13, 1],
];

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Results of the session in progress, oldest first. */
const SESSION: GameResult[] = ['win', 'win', 'draw', 'loss', 'win', 'win', 'loss', 'draw', 'loss', 'loss'];

export function buildSample(now = Date.now()): Sample {
  const rand = seeded(64);
  const ratings: Record<string, number> = { blitz: 2104, bullet: 2051, rapid: 2168 };
  const games: GameRecord[] = [];

  const add = (startTime: number, result: GameResult, opening: string, speedIndex: number) => {
    const [speed, timeControl, length] = SPEEDS[speedIndex];
    const opponentRating = Math.round(ratings[speed] + (rand() - 0.5) * 130);
    const expected = 1 / (1 + 10 ** ((opponentRating - ratings[speed]) / 400));
    const score = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;
    const ratingDiff = Math.round(11 * (score - expected));
    ratings[speed] += ratingDiff;
    const endTime = startTime + Math.round(length * MINUTE * (0.7 + rand() * 0.7));
    games.push({
      id: `sample-${games.length + 1}`,
      opponent: `sample_opponent_${String(1 + Math.floor(rand() * 90)).padStart(2, '0')}`,
      opponentRating,
      color: rand() < 0.5 ? 'white' : 'black',
      result,
      ratingDiff,
      ratingAfter: ratings[speed],
      opening,
      rated: true,
      timeControl,
      speed,
      startTime,
      endTime,
    });
    return endTime;
  };

  const pickOpening = () => {
    let roll = rand() * 100;
    return OPENINGS.find(([, weight]) => (roll -= weight) < 0) ?? OPENINGS[0];
  };

  // Past sessions, oldest first.
  for (let day = 44; day >= 1; day--) {
    if (rand() < 0.35) continue;
    let t = now - day * DAY - rand() * 3 * 60 * MINUTE;
    const count = 4 + Math.floor(rand() * 13);
    const roll = rand();
    const speedIndex = SPEEDS.findIndex(([, , , edge]) => roll <= edge);
    for (let i = 0; i < count; i++) {
      const [name, , winChance] = pickOpening();
      const r = rand();
      const result = r < winChance - 0.03 ? 'win' : r < winChance + 0.05 ? 'draw' : 'loss';
      t = add(t, result, name, speedIndex) + (0.5 + rand() * 3) * MINUTE;
    }
  }

  // The session in progress: ten blitz games, the last one just over.
  let t = now - 56 * MINUTE;
  for (const result of SESSION) {
    t = add(t, result, pickOpening()[0], 0) + 1.6 * MINUTE;
  }

  const history = (['blitz', 'bullet', 'rapid'] as const).map((speed) => {
    const points: { date: number; rating: number }[] = [];
    let rating = ratings[speed];
    // Walk backwards from today's rating to a weaker player three years ago.
    for (let day = 0; day < 1100; day += 1 + Math.floor(rand() * 5)) {
      points.push({ date: now - day * DAY, rating: Math.round(rating) });
      rating -= 1 + (rand() - 0.5) * 26;
    }
    return { speed, name: speed, points: points.reverse() };
  });

  const perf = (speed: string, extra: number) => {
    const played = games.filter((g) => g.speed === speed);
    return {
      games: played.length + extra,
      rating: ratings[speed],
      rd: 45,
      prog: played.slice(-12).reduce((sum, g) => sum + (g.ratingDiff ?? 0), 0),
    };
  };

  return {
    status: { id: SAMPLE_NAME, name: SAMPLE_NAME, online: true, playing: true, playingId: 'sample-live' },
    summary: {
      id: 'sample-live',
      white: { name: SAMPLE_NAME, rating: ratings.blitz },
      black: { name: 'sample_opponent_07', rating: 2131 },
      kind: 'Blitz 3+0, rated',
    },
    games: games.sort((a, b) => b.endTime - a.endTime),
    profile: {
      username: SAMPLE_NAME,
      perfs: { bullet: perf('bullet', 1840), blitz: perf('blitz', 3120), rapid: perf('rapid', 410) },
    },
    history,
    gameDetectedAt: now - 74_000,
  };
}
