import { useMemo, useState } from 'react';
import type { GameRecord, Profile } from '../types';
import { formatPoints, formatSigned, plural } from '../utils/format';
import {
  computeDetailedInsights,
  computeInsights,
  filterBySpeed,
  type ColorRecord,
  type OpeningRecord,
} from '../utils/insights';
import { orderSpeeds, speedLabel } from '../utils/speeds';
import { Choice } from './Choice';

interface RecordPanelProps {
  recent: GameRecord[];
  today: GameRecord[];
  week: GameRecord[];
  session: GameRecord[];
  perfs: Profile['perfs'];
  loading: boolean;
}

type Scope = 'recent' | 'week' | 'today' | 'session';

const SCOPES: { id: Scope; label: string }[] = [
  { id: 'recent', label: 'Recent' },
  { id: 'week', label: 'Last week' },
  { id: 'today', label: 'Today' },
  { id: 'session', label: 'Session' },
];

export function RecordPanel({ recent, today, week, session, perfs, loading }: RecordPanelProps) {
  const [scope, setScope] = useState<Scope>('recent');
  const [speed, setSpeed] = useState('all');

  // Offer only the speeds this player has played.
  const speeds = useMemo(() => {
    const keys = new Set(recent.map((g) => g.speed));
    for (const k of Object.keys(perfs)) if ((perfs[k]?.games ?? 0) > 0) keys.add(k);
    return orderSpeeds(keys);
  }, [perfs, recent]);

  const games = useMemo(
    () => filterBySpeed({ recent, week, today, session }[scope], speed),
    [recent, week, today, session, scope, speed],
  );
  const insights = useMemo(() => computeInsights(games), [games]);
  const d = useMemo(() => computeDetailedInsights(games), [games]);
  const { type, count } = insights.currentStreak;
  const streak =
    type === 'win' ? plural(count, 'win') : type === 'loss' ? plural(count, 'loss', 'losses') : plural(count, 'draw');

  return (
    <section className="block record" id="record" aria-labelledby="h-record">
      <div className="block__head">
        <h2 className="block__title" id="h-record">
          Record
        </h2>
        <div className="block__controls">
          <Choice
            label="Speed"
            value={speed}
            onChange={setSpeed}
            options={[{ id: 'all', label: 'All speeds' }, ...speeds.map((s) => ({ id: s, label: speedLabel(s) }))]}
          />
          <Choice label="Games counted" value={scope} onChange={(id) => setScope(id as Scope)} options={SCOPES} />
        </div>
      </div>

      {games.length === 0 ? (
        <p className="note">{loading ? 'Waiting for the games.' : 'No games in this view yet.'}</p>
      ) : (
        <>
          <div className="pair">
            <ColorSide label="With White" tone="light" rec={insights.white} />
            <ColorSide label="With Black" tone="dark" rec={insights.black} />
          </div>
          <dl className="facts facts--wide">
            <Fact k="Score" v={`${formatPoints(d.wins, d.draws)} out of ${d.total}${d.winRate === null ? '' : `, ${d.winRate}%`}`} />
            <Fact k="Rating change" v={d.netElo === null ? 'No rated games' : formatSigned(d.netElo)} />
            <Fact k="Average opponent" v={d.avgOpponent === null ? 'Unknown' : String(d.avgOpponent)} />
            <Fact k="Rated games" v={`${d.ratedCount} of ${d.total}`} />
            <Fact k="Usual time control" v={d.topTimeControl?.label ?? 'Unknown'} />
            <Fact k="Current streak" v={count ? streak : 'None'} />
            <Fact k="Longest winning run" v={plural(insights.bestWinStreak, 'game')} />
            <Fact k="Longest losing run" v={plural(insights.bestLossStreak, 'game')} />
            {d.bestGame && <Fact k="Best result" v={`${formatSigned(d.bestGame.ratingDiff)} against ${d.bestGame.opponent}`} />}
            {d.worstGame && (
              <Fact k="Worst result" v={`${formatSigned(d.worstGame.ratingDiff)} against ${d.worstGame.opponent}`} />
            )}
            {d.bestOpening && <Fact k="Best opening" v={openingText(d.bestOpening)} />}
            {d.worstOpening && <Fact k="Worst opening" v={openingText(d.worstOpening)} />}
          </dl>
        </>
      )}

      <Lifetime perfs={perfs} speed={speed} />
    </section>
  );
}

function openingText(o: OpeningRecord) {
  return `${o.name}, ${o.winRate}% over ${plural(o.total, 'game')}`;
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function ColorSide({ label, tone, rec }: { label: string; tone: 'light' | 'dark'; rec: ColorRecord }) {
  const total = rec.wins + rec.draws + rec.losses;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return (
    <div className={`side square square--${tone}`}>
      <h3 className="side__title">{label}</h3>
      {total === 0 ? (
        <p>No games.</p>
      ) : (
        <>
          <p className="side__score">
            {formatPoints(rec.wins, rec.draws)} <span>out of {total}</span>
          </p>
          <div className="wdl" aria-hidden="true">
            {rec.wins > 0 && <span className="wdl__win" style={{ flexGrow: rec.wins }} />}
            {rec.draws > 0 && <span className="wdl__draw" style={{ flexGrow: rec.draws }} />}
            {rec.losses > 0 && <span className="wdl__loss" style={{ flexGrow: rec.losses }} />}
          </div>
          <p className="side__split">
            <span className="side__win">Won {pct(rec.wins)}%</span>
            <span className="side__draw">Drew {pct(rec.draws)}%</span>
            <span className="side__loss">Lost {pct(rec.losses)}%</span>
          </p>
        </>
      )}
    </div>
  );
}

/** Lifetime ratings, straight from the player's Lichess profile. */
function Lifetime({ perfs, speed }: { perfs: Profile['perfs']; speed: string }) {
  const rows = orderSpeeds(Object.keys(perfs)).filter((s) => (speed === 'all' || s === speed) && perfs[s].games > 0);
  if (rows.length === 0) return null;
  return (
    <div className="table-wrap">
      <table className="table lifetime">
        <caption>Lifetime, from the Lichess profile</caption>
        <thead>
          <tr>
            <th scope="col">Speed</th>
            <th scope="col">Rating</th>
            <th scope="col">Games</th>
            <th scope="col">Last 12</th>
            <th scope="col">Deviation</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const p = perfs[s];
            return (
              <tr key={s}>
                <th scope="row">{speedLabel(s)}</th>
                <td>
                  {p.rating}
                  {p.prov && ' (provisional)'}
                </td>
                <td>{p.games.toLocaleString()}</td>
                <td>{formatSigned(p.prog)}</td>
                <td>{typeof p.rd === 'number' ? `±${p.rd}` : ''}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
