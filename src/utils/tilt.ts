import type { GameRecord, GameResult, StatBlock } from '../types';
import { computeSessions } from './sessions';
import { computeStats } from './stats';

export interface TiltPart {
  label: string;
  value: number;
  note: string;
}

export interface Tilt {
  score: number;
  band: string;
  text: string;
  stats: StatBlock;
  parts: TiltPart[];
}

/** Where each band begins on the 0 to 100 dial. */
export const TILT_BANDS = [
  { from: 0, name: 'Stable' },
  { from: 34, name: 'Guarded' },
  { from: 56, name: 'Volatile' },
  { from: 78, name: 'Critical' },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function streakOf(newest: GameRecord[]): { type: GameResult | null; count: number } {
  const type = newest[0]?.result ?? null;
  let count = 0;
  while (count < newest.length && newest[count].result === type) count++;
  return { type, count };
}

function averageGapMinutes(newest: GameRecord[]) {
  const ends = newest.slice(0, 7).map((g) => g.endTime);
  if (ends.length < 2) return null;
  return (ends[0] - ends[ends.length - 1]) / 60_000 / (ends.length - 1);
}

function comment(score: number, stats: StatBlock, streak: ReturnType<typeof streakOf>) {
  const ahead = stats.wins > stats.losses;
  if (score >= 78) {
    return streak.type === 'loss' && streak.count >= 3
      ? `${streak.count} losses in a row. A normal person takes a water break here.`
      : 'The session is getting loud. One clean win would help.';
  }
  if (score >= 56) {
    return ahead ? 'Ahead on points, shaky on nerves.' : 'A little underwater. Not doomed, but the board is asking questions.';
  }
  if (score >= 34) {
    return ahead ? 'Some chaos, wheels still attached.' : 'Slightly messy, still recoverable.';
  }
  return ahead ? 'Smooth session. The meter is basically unemployed.' : 'Quiet board, quiet mood.';
}

/** A light-hearted read of how a session is going, from results alone. */
export function computeTilt(games: GameRecord[], gapMinutes: number): Tilt | null {
  const sessions = computeSessions(games, gapMinutes * 60_000);
  const session = sessions[sessions.length - 1];
  if (!session) return null;

  const newest = [...session.games].sort((a, b) => b.endTime - a.endTime);
  const stats = computeStats(session.games);
  const streak = streakOf(newest);
  const pace = averageGapMinutes(newest);

  const drawDrag = stats.draws >= 2 && stats.wins === 0 ? 8 : 0;
  const pressure = clamp(Math.round((stats.losses / stats.total) * 70 + drawDrag), 0, 100);
  const streakPenalty = streak.type === 'loss' ? Math.min(streak.count * 14, 42) : 0;
  const rating = stats.eloChange === null ? 0 : clamp(-stats.eloChange, 0, 45);
  const pacePenalty = pace !== null && pace <= 4 && stats.losses > 0 ? 10 : pace !== null && pace <= 8 ? 5 : 0;
  const relief =
    (ahead(stats) ? Math.min((stats.wins - stats.losses) * 8, 22) : 0) +
    (streak.type === 'win' ? Math.min(streak.count * 10, 26) : 0);

  const score = clamp(pressure + streakPenalty + rating + pacePenalty - relief, 0, 100);
  const band = [...TILT_BANDS].reverse().find((b) => score >= b.from) ?? TILT_BANDS[0];

  return {
    score,
    band: band.name,
    text: comment(score, stats, streak),
    stats,
    parts: [
      { label: 'Share of losses', value: pressure, note: `${stats.losses} of ${stats.total}` },
      { label: 'Losing streak', value: streakPenalty, note: streak.type === 'loss' ? `${streak.count} in a row` : 'none' },
      { label: 'Rating lost', value: rating, note: rating ? `${rating} points` : 'none' },
      { label: 'Fast rematches', value: pacePenalty, note: pace === null ? 'one game' : `one every ${Math.max(1, Math.round(pace))} min` },
      { label: 'Wins', value: -relief, note: relief ? 'cooling it down' : 'no relief yet' },
    ],
  };
}

function ahead(stats: StatBlock) {
  return stats.wins > stats.losses;
}
