import { useMemo, useState } from 'react';
import type { GameRecord } from '../types';
import { plural } from '../utils/format';
import { computeOpeningTable, winRate, type ColorRecord, type OpeningTableRow } from '../utils/insights';
import { isSampleId } from '../utils/names';

type SortKey = 'popular' | 'best' | 'worst' | 'white' | 'black' | 'opponent' | 'recent';
type Side = 'white' | 'black';

const SORTS: [SortKey, string][] = [
  ['popular', 'Most played'],
  ['best', 'Best score'],
  ['worst', 'Worst score'],
  ['white', 'Best as White'],
  ['black', 'Best as Black'],
  ['opponent', 'Most losses'],
  ['recent', 'Most recent'],
];

const PREVIEW = 8;

function totalOf(rec: ColorRecord) {
  return rec.wins + rec.losses + rec.draws;
}

function percent(rate: number | null) {
  return rate === null ? '' : `${rate}%`;
}

function lastPlayed(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Best (dir 1) or worst (dir -1) opening for one colour, with enough games behind it. */
function extreme(rows: OpeningTableRow[], side: Side, dir: 1 | -1, minGames: number) {
  return (
    rows
      .filter((r) => totalOf(r[side]) >= Math.max(1, minGames))
      .sort(
        (a, b) =>
          dir * ((winRate(b[side]) ?? 0) - (winRate(a[side]) ?? 0)) || totalOf(b[side]) - totalOf(a[side]),
      )[0] ?? null
  );
}

export function OpeningsCard({ games, loading }: { games: GameRecord[]; loading: boolean }) {
  const [sort, setSort] = useState<SortKey>('popular');
  const [minGames, setMinGames] = useState(3);
  const [showAll, setShowAll] = useState(false);
  const openings = useMemo(() => computeOpeningTable(games), [games]);
  const sorted = useMemo(() => {
    const rows = openings.filter((o) => o.total >= minGames);
    if (sort === 'best') return rows.sort((a, b) => b.winRate - a.winRate || b.total - a.total);
    if (sort === 'worst') return rows.sort((a, b) => a.winRate - b.winRate || b.total - a.total);
    if (sort === 'opponent') return rows.sort((a, b) => b.opponentWins - a.opponentWins || a.winRate - b.winRate);
    if (sort === 'recent') return rows.sort((a, b) => b.lastPlayed - a.lastPlayed);
    if (sort === 'white' || sort === 'black') {
      return rows
        .filter((r) => totalOf(r[sort]) >= minGames)
        .sort((a, b) => (winRate(b[sort]) ?? 0) - (winRate(a[sort]) ?? 0) || totalOf(b[sort]) - totalOf(a[sort]));
    }
    return rows;
  }, [minGames, openings, sort]);
  const rows = showAll ? sorted : sorted.slice(0, PREVIEW);

  return (
    <section className="block" id="openings" aria-labelledby="h-openings">
      <div className="block__head">
        <h2 className="block__title" id="h-openings">
          Openings
        </h2>
        {openings.length > 0 && (
          <div className="block__controls">
            <label className="inline-select">
              Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                {SORTS.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label.toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-select">
              with at least
              <select value={minGames} onChange={(e) => setMinGames(Number(e.target.value))}>
                {[1, 2, 3, 5, 10].map((n) => (
                  <option key={n} value={n}>
                    {plural(n, 'game')}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {openings.length === 0 ? (
        <p className="note">{loading ? 'Waiting for the games.' : 'No opening names in the recent games.'}</p>
      ) : (
        <>
          <div className="pair">
            <Extremes side="white" rows={openings} minGames={minGames} />
            <Extremes side="black" rows={openings} minGames={minGames} />
          </div>

          {sorted.length === 0 ? (
            <p className="note">No opening has {plural(minGames, 'game')} here. Lower the minimum to see more.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Opening</th>
                    <th scope="col">Games</th>
                    <th scope="col">Score</th>
                    <th scope="col" className="wide-only">
                      Won, drew, lost
                    </th>
                    <th scope="col" className="mid-only">
                      White
                    </th>
                    <th scope="col" className="mid-only">
                      Black
                    </th>
                    <th scope="col" className="wide-only">
                      Avg opponent
                    </th>
                    <th scope="col" className="mid-only">
                      Last
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.name}>
                      <th scope="row">{r.name}</th>
                      <td>{r.total}</td>
                      <td>{r.winRate}%</td>
                      <td className="wide-only">
                        {r.wins}, {r.draws}, {r.losses}
                      </td>
                      <td className="mid-only">{percent(winRate(r.white))}</td>
                      <td className="mid-only">{percent(winRate(r.black))}</td>
                      <td className="wide-only">{r.avgOpponent ?? ''}</td>
                      <td className="mid-only">
                        {isSampleId(r.lastGameId) ? (
                          lastPlayed(r.lastPlayed)
                        ) : (
                          <a href={`https://lichess.org/${r.lastGameId}`} target="_blank" rel="noopener noreferrer">
                            {lastPlayed(r.lastPlayed)}
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {sorted.length > PREVIEW && (
            <button className="link" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show fewer' : `Show all ${sorted.length} openings`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

function Extremes({ side, rows, minGames }: { side: Side; rows: OpeningTableRow[]; minGames: number }) {
  const best = extreme(rows, side, 1, minGames);
  const worst = extreme(rows, side, -1, minGames);
  const line = (r: OpeningTableRow) => `${winRate(r[side])}% over ${plural(totalOf(r[side]), 'game')}`;
  return (
    <div className={`side square square--${side === 'white' ? 'light' : 'dark'}`}>
      <h3 className="side__title">With {side === 'white' ? 'White' : 'Black'}</h3>
      {best && worst ? (
        <dl className="extremes">
          <div>
            <dt>Best</dt>
            <dd>
              {best.name} <span>{line(best)}</span>
            </dd>
          </div>
          {worst !== best && (
            <div>
              <dt>Worst</dt>
              <dd>
                {worst.name} <span>{line(worst)}</span>
              </dd>
            </div>
          )}
        </dl>
      ) : (
        <p>Not enough games yet.</p>
      )}
    </div>
  );
}
