import type { ReactNode } from 'react';
import type { useTv } from '../hooks/useTv';
import { formatTime } from '../utils/format';
import { Playing } from './Playing';

interface HallProps {
  tv: ReturnType<typeof useTv>;
  search: ReactNode;
  roster: ReactNode;
  tools: ReactNode;
  onSelect: (name: string) => void;
  onExample: () => void;
}

export function Hall({ tv, search, roster, tools, onSelect, onExample }: HallProps) {
  return (
    <main className="hall">
      <div className="hall__top">
        <p className="brand">Lichess Friend Watcher</p>
        <div className="bar__tools">{tools}</div>
      </div>
      <div className="hall__intro">
        <h1>Who&apos;s playing?</h1>
        <p className="hall__copy">
          Lichess Friend Watcher lights up when your friend starts a game, and shows how their session is really going.
        </p>
        {search}
        <button className="link" onClick={onExample}>
          See an example first
        </button>
      </div>
      {roster}
      <section className="now" aria-labelledby="now-title">
        <div className="now__head">
          <h2 id="now-title">In a game right now</h2>
          <p className="note" aria-live="polite">
            {tv.checkedAt ? (
              <>
                The top game on every Lichess TV channel at {formatTime(tv.checkedAt)}. Pick anyone to follow.
                {tv.error && ' The last refresh failed, so some may be over.'}
              </>
            ) : tv.error ? (
              <>
                The live list did not load. {tv.error}{' '}
                <button className="link" onClick={tv.refresh} disabled={tv.loading}>
                  Try again
                </button>
              </>
            ) : (
              'Asking Lichess who is playing.'
            )}
          </p>
        </div>
        <Playing games={tv.games} onSelect={onSelect} />
      </section>
    </main>
  );
}
