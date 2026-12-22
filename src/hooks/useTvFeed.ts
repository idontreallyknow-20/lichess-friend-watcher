import { useEffect, useState } from 'react';
import { streamTvFeed } from '../api/lichess';
import type { TvFeedGame } from '../types';

const RETRY_MS = 8_000;

/**
 * The top game on Lichess TV, move by move. The stream closes while the page is out of
 * sight and picks the current game up again on return.
 */
export function useTvFeed(active: boolean) {
  const [game, setGame] = useState<TvFeedGame | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    let stop: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const open = async () => {
      clearTimeout(timer);
      if (stop || document.hidden) return;
      const mine = (stop = new AbortController());
      try {
        await streamTvFeed(mine.signal, (update) => {
          setError(null);
          setGame((was) => update(was));
        });
      } catch (e) {
        if (!mine.signal.aborted) setError(e instanceof Error ? e.message : 'Something went wrong.');
      }
      if (stop === mine) stop = null;
      if (!mine.signal.aborted) timer = setTimeout(open, RETRY_MS);
    };
    const onSight = () => {
      if (document.hidden) {
        stop?.abort();
        stop = null;
        clearTimeout(timer);
      } else open();
    };

    open();
    document.addEventListener('visibilitychange', onSight);
    return () => {
      document.removeEventListener('visibilitychange', onSight);
      clearTimeout(timer);
      stop?.abort();
    };
  }, [active]);

  return { game, error };
}
