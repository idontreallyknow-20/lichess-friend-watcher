import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { GameRecord, Profile, RatingHistorySeries } from '../types';
import { formatSigned } from '../utils/format';
import { orderSpeeds, speedLabel } from '../utils/speeds';
import { Choice } from './Choice';

interface TrendCardProps {
  games: GameRecord[];
  history: RatingHistorySeries[];
  perfs: Profile['perfs'];
  loading: boolean;
  error: string | null;
}

interface Point {
  date: number;
  rating: number;
}

const DAY = 86_400_000;
const RANGES = [
  { id: '90', label: '3 months' },
  { id: '365', label: 'Year' },
  { id: 'all', label: 'All' },
];

function seriesFromGames(games: GameRecord[], speed: string): Point[] {
  return games
    .filter((g) => g.speed === speed && g.rated && g.ratingAfter !== null)
    .map((g) => ({ date: g.endTime, rating: g.ratingAfter as number }))
    .sort((a, b) => a.date - b.date);
}

function dateText(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function yTicks(min: number, max: number) {
  const step = [10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => (max - min) / s <= 4) ?? 1000;
  const ticks = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) ticks.push(v);
  return ticks;
}

function xTicks(from: number, to: number, width: number) {
  const months = Math.max(1, (to - from) / (30.4 * DAY));
  const step = [1, 2, 3, 6, 12, 24, 36].find((s) => months / s <= width / 90) ?? 60;
  const ticks: { date: number; label: string }[] = [];
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  d.setMonth(Math.ceil((d.getMonth() + 1) / step) * step);
  while (d.getTime() < to) {
    const january = d.getMonth() === 0;
    ticks.push({
      date: d.getTime(),
      label: january ? String(d.getFullYear()) : d.toLocaleDateString(undefined, { month: 'short' }),
    });
    d.setMonth(d.getMonth() + step);
  }
  return ticks;
}

export function TrendCard({ games, history, perfs, loading, error }: TrendCardProps) {
  const speeds = useMemo(() => {
    const keys = new Set(history.map((s) => s.speed));
    for (const key of Object.keys(perfs)) if ((perfs[key]?.games ?? 0) > 0) keys.add(key);
    return orderSpeeds(keys);
  }, [history, perfs]);

  const [speed, setSpeed] = useState('blitz');
  const [range, setRange] = useState('all');
  const active = speeds.includes(speed) ? speed : (speeds[0] ?? 'blitz');
  const full = useMemo(() => {
    const series = history.find((s) => s.speed === active);
    return series?.points.length ? series.points : seriesFromGames(games, active);
  }, [history, games, active]);
  const points = useMemo(
    () => (range === 'all' ? full : full.filter((p) => p.date >= Date.now() - Number(range) * DAY)),
    [full, range],
  );
  const current = perfs[active]?.rating ?? full[full.length - 1]?.rating ?? null;
  const delta = points.length >= 2 ? points[points.length - 1].rating - points[0].rating : null;

  return (
    <section className="block trend" id="rating" aria-labelledby="h-rating">
      <div className="block__head">
        <h2 className="block__title" id="h-rating">
          Rating
        </h2>
        {speeds.length > 0 && (
          <div className="block__controls">
            <Choice
              label="Speed"
              value={active}
              onChange={setSpeed}
              options={speeds.map((s) => ({ id: s, label: speedLabel(s) }))}
            />
            <Choice label="Period" value={range} onChange={setRange} options={RANGES} />
          </div>
        )}
      </div>
      {error && <p className="note">{error}</p>}
      {current !== null && (
        <p className="score">
          <span className="score__points">{current}</span>
          <span className="score__of">
            {speedLabel(active)}
            {delta !== null && points.length >= 2 && `, ${formatSigned(delta)} since ${dateText(points[0].date)}`}
          </span>
        </p>
      )}
      {points.length >= 2 ? (
        <Chart points={points} />
      ) : (
        <p className="note">
          {loading ? 'Loading the rating history.' : 'Not enough rated games in this period to draw a line.'}
        </p>
      )}
    </section>
  );
}

const H = 260;
const PAD = { top: 12, right: 8, bottom: 26, left: 44 };

function Chart({ points }: { points: Point[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const [hover, setHover] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(Math.max(240, el.clientWidth)));
    setWidth(Math.max(240, el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { x, y, line, ys, xs } = useMemo(() => {
    const from = points[0].date;
    const to = points[points.length - 1].date;
    const ratings = points.map((p) => p.rating);
    let min = Math.min(...ratings);
    let max = Math.max(...ratings);
    const pad = Math.max(8, (max - min) * 0.08);
    min -= pad;
    max += pad;
    const x = (d: number) => PAD.left + ((d - from) / (to - from || 1)) * (width - PAD.left - PAD.right);
    const y = (r: number) => PAD.top + (1 - (r - min) / (max - min)) * (H - PAD.top - PAD.bottom);
    return {
      x,
      y,
      line: points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.rating).toFixed(1)}`).join(''),
      ys: yTicks(min, max),
      xs: xTicks(from, to, width),
    };
  }, [points, width]);

  const shown = hover === null ? null : points[Math.min(hover, points.length - 1)];
  const last = points[points.length - 1];

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(points[i].date) - px) < Math.abs(x(points[best].date) - px)) best = i;
    }
    setHover(best);
  };

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = Math.max(1, Math.round(points.length / 60));
    const at = hover ?? points.length - 1;
    const next =
      e.key === 'ArrowLeft' ? at - step : e.key === 'ArrowRight' ? at + step : e.key === 'Home' ? 0 : e.key === 'End' ? points.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    setHover(Math.max(0, Math.min(points.length - 1, next)));
  };

  const focus = shown ?? last;
  return (
    <div className="chart" ref={box}>
      <svg
        width={width}
        height={H}
        role="slider"
        tabIndex={0}
        aria-label="Rating over time. Use the arrow keys to read values."
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={hover ?? points.length - 1}
        aria-valuetext={`${focus.rating} on ${dateText(focus.date)}`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={onKey}
      >
        {ys.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className="chart__grid" />
            <text x={PAD.left - 10} y={y(v)} dy="0.35em" textAnchor="end" className="chart__label">
              {v}
            </text>
          </g>
        ))}
        {xs.map(({ date, label }) =>
          x(date) > PAD.left + 10 && x(date) < width - 24 ? (
            <text key={date} x={x(date)} y={H - 6} textAnchor="middle" className="chart__label">
              {label}
            </text>
          ) : null,
        )}
        <defs>
          <linearGradient id="under-line" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--live)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--live)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line}V${H - PAD.bottom}H${PAD.left}Z`} fill="url(#under-line)" />
        <path d={line} className="chart__line" />
        {shown && <line x1={x(shown.date)} x2={x(shown.date)} y1={PAD.top} y2={H - PAD.bottom} className="chart__cross" />}
        <circle cx={x(focus.date)} cy={y(focus.rating)} r="5" className="chart__dot" />
      </svg>
      {shown && (
        <p
          className="chart__tip"
          style={{ left: `clamp(64px, ${x(shown.date)}px, calc(100% - 64px))`, top: Math.max(0, y(shown.rating) - 58) }}
          aria-hidden="true"
        >
          <b>{shown.rating}</b> {dateText(shown.date)}
        </p>
      )}
    </div>
  );
}
