import type { GameRecord } from '../types';
import { formatSigned } from '../utils/format';

const MARK = { win: '1', draw: '½', loss: '0' };
const WORD = { win: 'Won', draw: 'Drew', loss: 'Lost' };

export function gameSummary(g: GameRecord): string {
  const diff = g.ratingDiff === null ? '' : `, ${formatSigned(g.ratingDiff)}`;
  return `${WORD[g.result]} as ${g.color === 'white' ? 'White' : 'Black'} against ${g.opponent}${diff}`;
}

/**
 * One finished game, written the way a tournament crosstable does it: 1, ½ or 0,
 * on the colour the player had.
 */
export function GameSquare({ game }: { game: GameRecord }) {
  return (
    <span className={`game square square--${game.color === 'white' ? 'light' : 'dark'}`} title={gameSummary(game)}>
      <span aria-hidden="true">{MARK[game.result]}</span>
      <span className="visually-hidden">{gameSummary(game)}</span>
    </span>
  );
}
