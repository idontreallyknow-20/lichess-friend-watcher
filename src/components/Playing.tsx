import type { TvGame } from '../types';
import { Light } from './Light';

/** Everyone at the top of a Lichess TV channel, as a list of names. */
export function Playing({ games, onSelect }: { games: TvGame[]; onSelect: (name: string) => void }) {
  if (games.length === 0) return null;
  return (
    <ul className="playing">
      {games.map((game, i) => (
        <li key={game.channel}>
          <button key={game.gameId} style={{ animationDelay: `${i * 28}ms` }} onClick={() => onSelect(game.name)}>
            <Light state="playing" />
            <span className="playing__name">
              {game.title && <b>{game.title}</b>} {game.name}
            </span>
            <span className="playing__channel">{game.channel}</span>
            <span className="playing__rating">{game.rating ?? ''}</span>
            <span className="visually-hidden">. Follow.</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
