import { useEffect, useState } from 'react';
import { fetchProfile } from '../api/lichess';
import type { Profile } from '../types';

/** After a failure, wait out a possible rate limit before asking again. */
const RETRY_MS = 65_000;

/** Loads a user's profile (perf ratings) whenever the watched username changes. */
export function useProfile(username: string | null) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!username) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    let retry: number | undefined;
    setLoading(true);
    fetchProfile(username)
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch(() => {
        if (cancelled) return;
        setProfile(null);
        retry = window.setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, [username, attempt]);

  return { profile, loading };
}
