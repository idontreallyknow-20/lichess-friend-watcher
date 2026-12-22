import { useMemo } from 'react';
import type { GameRecord } from '../types';
import { formatSigned } from '../utils/format';
import { computeTilt } from '../utils/tilt';

interface TiltMeterProps {
  games: GameRecord[];
  gapMinutes: number;
  loading: boolean;
}

const R = 130;
const C = 150;

/** A point on the arc: 0 is far left, 100 is far right, over the top. */
function at(value: number, radius: number): [number, number] {
  const a = Math.PI * (1 + value / 100);
  return [C + Math.cos(a) * radius, C + Math.sin(a) * radius];
}

function arc(from: number, to: number) {
  const [x1, y1] = at(from, R);
  const [x2, y2] = at(to, R);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** How rattled the session looks, 0 to 100, from results alone. */
export function TiltMeter({ games, gapMinutes, loading }: TiltMeterProps) {
  const tilt = useMemo(() => computeTilt(games, gapMinutes), [games, gapMinutes]);
  const score = tilt?.score ?? 0;

  return (
    <section className="block tilt" id="tilt" aria-labelledby="h-tilt">
      <h2 className="block__title" id="h-tilt">
        Tilt
      </h2>
      <div
        className="tilt__dial"
        role="meter"
        aria-label="Tilt"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        aria-valuetext={tilt ? `${tilt.band}, ${score} out of 100` : 'No reading'}
      >
        <svg viewBox="0 0 300 168" aria-hidden="true">
          <defs>
            <linearGradient id="tilt-heat">
              <stop offset="0" stopColor="#35e6a2" />
              <stop offset="0.5" stopColor="#ffd25c" />
              <stop offset="1" stopColor="#ff4d4d" />
            </linearGradient>
          </defs>
          <path d={arc(0, 100)} className="dial__track" />
          {tilt && score > 0 && <path d={arc(0, 100)} className="dial__fill" pathLength={100} strokeDasharray={`${score} 200`} stroke="url(#tilt-heat)" />}
        </svg>
        {tilt && (
          <p className="tilt__score">
            {score}
            <span>{tilt.band}</span>
          </p>
        )}
      </div>
      {tilt ? (
        <>
          <p className="tilt__text">{tilt.text}</p>
          <table className="sum">
            <tbody>
              {tilt.parts.map((p) => (
                <tr key={p.label}>
                  <th scope="row">
                    {p.label} <span>{p.note}</span>
                  </th>
                  <td>{p.value === 0 ? '0' : formatSigned(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="note">{loading ? 'Waiting for the games.' : 'No session yet, so no reading.'}</p>
      )}
    </section>
  );
}
