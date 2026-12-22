import type { GameRecord } from '../types';
import { formatSigned } from '../utils/format';

const MARK = { win: '1', draw: '½', loss: '0' };
const WORD = { win: 'Won', draw: 'Drew', loss: 'Lost' };

export function gameSummary(g: GameRecord): string {
  const diff = g.ratingDiff === null ? '' : `, ${formatSigned(g.ratingDiff)}`;
  return `${WORD[g.result]} as ${g.color === 'white' ? 'White' : 'Black'} against ${g.opponent}${diff}`;
}

/** One finished game: 1, a half or 0, the way a tournament table writes it. */
export function GameChip({ game }: { game: GameRecord }) {
  return (
    <span className={`game game--${game.result}`} title={gameSummary(game)}>
      <span aria-hidden="true">{MARK[game.result]}</span>
      <span className="visually-hidden">{gameSummary(game)}</span>
    </span>
  );
}
