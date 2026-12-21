import type { TvGame } from '../types';
import { fitName } from '../utils/names';

interface WallProps {
  games: TvGame[];
  onSelect: (name: string, square: HTMLElement) => void;
}

const SQUARES = 16;

/**
 * Sixteen squares, one per Lichess TV channel. A square is light when its player
 * has White and dark when they have Black. Until the answer arrives it is a
 * plain, empty chessboard.
 */
export function Wall({ games, onSelect }: WallProps) {
  return (
    <ul className="wall" aria-label="Top games on Lichess right now">
      {Array.from({ length: SQUARES }, (_, i) => {
        const game = games[i];
        const rest = (i + Math.floor(i / 4)) % 2 === 0 ? 'light' : 'dark';
        if (!game) return <li key={i} className={`wall__cell square square--${rest} wall__cell--empty`} aria-hidden="true" />;
        const tone = game.color === 'white' ? 'light' : 'dark';
        return (
          <li key={i} className="wall__cell">
            <button
              // A new game turns the square over.
              key={game.gameId}
              className={`wall__square square square--${tone}`}
              style={{ animationDelay: `${(i % 4) * 45 + Math.floor(i / 4) * 70}ms` }}
              onClick={(e) => onSelect(game.name, e.currentTarget)}
            >
              <span className="wall__channel">{game.channel}</span>
              <span className="wall__rating">
                {game.title && <b>{game.title}</b>} {game.rating ?? ''}
              </span>
              <span className="wall__name" style={fitName(game.name, 15)}>
                {game.name}
              </span>
              <span className="visually-hidden">
                , playing {game.color === 'white' ? 'White' : 'Black'}. Watch.
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
