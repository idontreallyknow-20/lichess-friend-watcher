import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchStatuses, isPaused } from '../api/lichess';
import type { UserStatus } from '../types';

/** Poll interval. Kept well above 5s to respect Lichess rate limits. */
export const POLL_INTERVAL_MS = 7000;

export interface StatusState {
  status: UserStatus | null;
  lastChecked: number | null;
  /** When this app first detected the current game id. null when not playing. */
  gameDetectedAt: number | null;
  /** Status of the other saved players, from the same request. */
  others: UserStatus[];
  /** True once Lichess has answered but knows nobody by this name. */
  unknown: boolean;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * Polls a user's live status every ~7s. Tracks when the current game was first
 * detected so the UI can show how long the game has been observed. `alsoAsk`
 * rides along in the same request, so a longer list costs nothing extra.
 */
export function useStatus(username: string | null, alsoAsk: string[] = []): StatusState {
  const [status, setStatus] = useState<UserStatus | null>(null);
  const [lastChecked, setLastChecked] = useState<number | null>(null);
  const [gameDetectedAt, setGameDetectedAt] = useState<number | null>(null);
  const [others, setOthers] = useState<UserStatus[]>([]);
  const [unknown, setUnknown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The game id we currently consider "active", to detect changes.
  const currentGameRef = useRef<string | null>(null);
  // The user being watched right now, so a slow response for a previous
  // player can't overwrite the current one's status.
  const activeUser = useRef<string | null>(null);
  const alsoAskRef = useRef(alsoAsk);
  alsoAskRef.current = alsoAsk;

  const poll = useCallback(async () => {
    if (!username || isPaused()) return;
    setLoading(true);
    try {
      const me = username.toLowerCase();
      const rest = alsoAskRef.current.map((n) => n.toLowerCase()).filter((n) => n !== me);
      const all = await fetchStatuses([me, ...rest]);
      if (activeUser.current !== username) return;
      const s = all.find((entry) => entry.id === me) ?? null;
      setStatus(s);
      setUnknown(s === null);
      setOthers(all.filter((entry) => entry.id !== me));
      setLastChecked(Date.now());
      setError(null);

      const gameId = s?.playing ? s.playingId : null;
      if (gameId !== currentGameRef.current) {
        currentGameRef.current = gameId;
        setGameDetectedAt(gameId ? Date.now() : null);
      }
    } catch (e) {
      if (activeUser.current !== username) return;
      setError(e instanceof Error ? e.message : 'Failed to fetch status.');
    } finally {
      if (activeUser.current === username) setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    // Reset state whenever the watched user changes.
    activeUser.current = username;
    currentGameRef.current = null;
    setStatus(null);
    setUnknown(false);
    setGameDetectedAt(null);
    setLastChecked(null);
    setError(null);
    setLoading(false);

    if (!username) return;
    poll();
    const id = setInterval(poll, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [username, poll]);

  return { status, lastChecked, gameDetectedAt, others, unknown, loading, error, refresh: poll };
}
