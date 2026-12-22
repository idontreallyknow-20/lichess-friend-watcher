import { useEffect, useState } from 'react';
import { fetchRatingHistory } from '../api/lichess';
import type { RatingHistorySeries } from '../types';

/** After a failure, wait out a possible rate limit before asking again. */
const RETRY_MS = 65_000;

export function useRatingHistory(username: string | null) {
  const [history, setHistory] = useState<RatingHistorySeries[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!username) {
      setHistory([]);
      setError(null);
      return;
    }

    let cancelled = false;
    let retry: number | undefined;
    setLoading(true);
    fetchRatingHistory(username)
      .then((next) => {
        if (!cancelled) {
          setHistory(next);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setHistory([]);
          setError(e instanceof Error ? e.message : 'Failed to fetch rating history.');
          retry = window.setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, [username, attempt]);

  return { history, loading, error };
}
