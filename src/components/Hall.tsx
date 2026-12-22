import type { ReactNode } from 'react';
import type { useTv } from '../hooks/useTv';
import { formatTime } from '../utils/format';
import { LiveBoard } from './LiveBoard';
import { Wall } from './Wall';

interface HallProps {
  tv: ReturnType<typeof useTv>;
  search: ReactNode;
  roster: ReactNode;
  tools: ReactNode;
  onSelect: (name: string, square: HTMLElement) => void;
  onExample: () => void;
}

export function Hall({ tv, search, roster, tools, onSelect, onExample }: HallProps) {
  return (
    <main className="hall">
      <div className="hall__desk">
        <div className="hall__tools">{tools}</div>
        <div className="hall__intro">
          <h1 className="hall__title">Lichess Friend Watcher</h1>
          <p className="hall__copy">
            See when a player is online, when their next game starts, and how their session is going. No engine, no advice.
          </p>
          {search}
          <p className="hall__example">
            No name in mind? Pick a player on the board, or{' '}
            <button className="link" onClick={onExample}>
              see an example
            </button>
            .
          </p>
          {roster}
        </div>
      </div>
      <LiveBoard onSelect={onSelect} />
      <section className="also" aria-labelledby="also-title">
        <div className="also__head">
          <h2 id="also-title">Also playing now</h2>
          <p className="hall__key" aria-live="polite">
            {tv.checkedAt ? (
              <>
                The top game on every Lichess TV channel at {formatTime(tv.checkedAt)}. A light square has White, a dark square has
                Black.
                {tv.error && ' The last refresh failed, so some may be over.'}
              </>
            ) : tv.error ? (
              <>
                The squares are empty because the live list did not load. {tv.error}{' '}
                <button className="link" onClick={tv.refresh} disabled={tv.loading}>
                  Try again
                </button>
              </>
            ) : (
              'Asking Lichess who is playing.'
            )}
          </p>
        </div>
        <Wall games={tv.games} onSelect={onSelect} />
      </section>
    </main>
  );
}
