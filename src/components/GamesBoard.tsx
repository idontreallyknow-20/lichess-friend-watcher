import { useState } from 'react';
import type { GameRecord } from '../types';
import { formatDateTime, formatPoints, formatSigned } from '../utils/format';
import { isSampleId } from '../utils/names';
import { computeStats } from '../utils/stats';
import { GameSquare } from './GameSquare';

interface GamesBoardProps {
  games: GameRecord[];
  loading: boolean;
  error: string | null;
}

const PREVIEW = 14;

/** The last 64 games as the 64 squares of a board, and the full list beside it. */
export function GamesBoard({ games, loading, error }: GamesBoardProps) {
  const [showAll, setShowAll] = useState(false);
  const board = games.slice(0, 64);
  const stats = computeStats(board);
  const rows = showAll ? games : games.slice(0, PREVIEW);

  return (
    <section className="block" id="games" aria-labelledby="h-games">
      <h2 className="block__title" id="h-games">
        {games.length >= 64 ? 'The last 64 games' : 'Recent games'}
      </h2>
      {error && (
        <p className="note" role="alert">
          {error}
          {games.length > 0 && ' Showing the last list that arrived.'}
        </p>
      )}
      {games.length === 0 ? (
        !error && <p className="note">{loading ? 'Waiting for the games.' : 'No finished games found.'}</p>
      ) : (
        <div className="games">
          <div className="games__board">
            <div className="board" aria-hidden="true">
              {board.map((g) => (
                <GameSquare key={g.id} game={g} />
              ))}
            </div>
            <p className="note">
              {formatPoints(stats.wins, stats.draws)} out of {stats.total}, newest at the top left. 1 is a win, ½ a draw, 0
              a loss. The square is the colour they played.
            </p>
          </div>
          <div className="games__list">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Result</th>
                    <th scope="col">Opponent</th>
                    <th scope="col">Rating</th>
                    <th scope="col">Time</th>
                    <th scope="col" className="wide-only">
                      Ended
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((g) => (
                    <tr key={g.id}>
                      <td>
                        <GameSquare game={g} />
                      </td>
                      <th scope="row">
                        {isSampleId(g.id) ? (
                          g.opponent
                        ) : (
                          <a
                            href={`https://lichess.org/${g.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Game against ${g.opponent} on Lichess`}
                          >
                            {g.opponent}
                          </a>
                        )}
                      </th>
                      <td>{g.ratingDiff === null ? 'casual' : formatSigned(g.ratingDiff)}</td>
                      <td>{g.timeControl}</td>
                      <td className="wide-only">{formatDateTime(g.endTime)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {games.length > PREVIEW && (
              <button className="link" onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Show fewer' : `Show all ${games.length} games`}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
