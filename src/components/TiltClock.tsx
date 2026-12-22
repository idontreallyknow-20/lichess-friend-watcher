import { useMemo } from 'react';
import type { GameRecord } from '../types';
import { formatSigned } from '../utils/format';
import { computeTilt, TILT_BANDS } from '../utils/tilt';

interface TiltClockProps {
  games: GameRecord[];
  gapMinutes: number;
  loading: boolean;
}

const C = 150;

function at(value: number, radius: number): [number, number] {
  const a = (value / 100) * Math.PI * 2;
  return [C + Math.sin(a) * radius, C - Math.cos(a) * radius];
}

function arc(from: number, to: number, r: number) {
  const [x1, y1] = at(from, r);
  const [x2, y2] = at(to, r);
  return `M${x1} ${y1}A${r} ${r} 0 ${to - from > 50 ? 1 : 0} 1 ${x2} ${y2}`;
}

/**
 * The tilt meter as the dial of an old tournament clock. The hand runs from 0
 * to 100; near the top it lifts the red flag, as it did when time ran out.
 */
export function TiltClock({ games, gapMinutes, loading }: TiltClockProps) {
  const tilt = useMemo(() => computeTilt(games, gapMinutes), [games, gapMinutes]);
  const score = tilt?.score ?? 0;
  const flagAngle = score >= 78 ? -((score - 78) / 22) * 74 - 10 : 0;

  return (
    <section className="block tilt" id="tilt" aria-labelledby="h-tilt">
      <h2 className="block__title" id="h-tilt">
        Tilt meter
      </h2>
      <div className="tilt__body">
        <div
          className="tilt__dial square square--light"
          role="meter"
          aria-label="Tilt meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={score}
          aria-valuetext={tilt ? `${tilt.band}, ${score} out of 100` : 'No reading'}
        >
          <svg viewBox="0 0 300 300" aria-hidden="true">
            {Array.from({ length: 50 }, (_, i) => {
              const v = i * 2;
              const major = v % 10 === 0;
              const [x1, y1] = at(v, 128);
              const [x2, y2] = at(v, major ? 114 : 121);
              return <line key={v} x1={x1} y1={y1} x2={x2} y2={y2} className={major ? 'dial__major' : 'dial__minor'} />;
            })}
            {TILT_BANDS.map((b, i) => (
              <path
                key={b.name}
                d={arc(b.from + (i ? 0.6 : 0), (TILT_BANDS[i + 1]?.from ?? 100) - 0.6, 138)}
                className={`dial__band ${tilt?.band === b.name ? 'dial__band--on' : ''} ${i === 3 ? 'dial__band--flag' : ''}`}
              />
            ))}
            {[0, 20, 40, 60, 80].map((v) => {
              const [x, y] = at(v, 97);
              return v === 0 ? null : (
                <text key={v} x={x} y={y} className="dial__number">
                  {v}
                </text>
              );
            })}
            <g className="dial__flag" style={{ transform: `rotate(${flagAngle}deg)` }}>
              <path d="M150 30l-7 40h14z" />
            </g>
            {tilt && (
              <g className="dial__hand" style={{ transform: `rotate(${score * 3.6}deg)` }}>
                <path d="M146 174L148.5 69h3L154 174z" />
              </g>
            )}
            <circle cx={C} cy={C} r="7" className="dial__hub" />
          </svg>
        </div>

        <div className="tilt__reading">
          {tilt ? (
            <>
              <p className="tilt__score">
                {tilt.band}, {score}
              </p>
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
        </div>
      </div>
    </section>
  );
}
