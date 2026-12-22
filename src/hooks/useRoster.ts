import { useEffect, useState } from 'react';
import { fetchStatuses } from '../api/lichess';
import type { UserStatus } from '../types';

/** Who among the saved players is around. One request a minute, whatever the count. */
export function useRoster(names: string[], active: boolean): UserStatus[] {
  const [statuses, setStatuses] = useState<UserStatus[]>([]);
  const key = [...names].map((n) => n.toLowerCase()).sort().join(',');

  useEffect(() => {
    if (!active || !key) return;
    let cancelled = false;
    const load = () => {
      if (document.hidden) return;
      fetchStatuses(key.split(','))
        .then((next) => !cancelled && setStatuses(next))
        .catch(() => undefined);
    };
    load();
    const id = setInterval(load, 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [key, active]);

  return statuses;
}
