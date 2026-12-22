import { useCallback, useEffect, useState } from 'react';
import { fetchTvGames } from '../api/lichess';
import type { TvGame } from '../types';

const REFRESH_MS = 60_000;

/**
 * The top games on Lichess right now, refreshed once a minute while the page is
 * in view. Keeps the last good answer when a refresh fails.
 */
export function useTv(active: boolean) {
  const [games, setGames] = useState<TvGame[]>([]);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const next = await fetchTvGames();
      if (next.length === 0) throw new Error('Lichess sent an empty list.');
      setGames(next);
      setCheckedAt(Date.now());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    load();
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [active, load]);

  return { games, checkedAt, error, loading, refresh: load };
}
