import { useEffect, useState } from 'react';

/**
 * useState backed by localStorage. Persists JSON-serializable values and keeps
 * working (in-memory only) if storage is unavailable. `migrate` turns whatever
 * an older version saved into a value this version understands.
 */
export function useLocalStorage<T>(key: string, initialValue: T, migrate?: (saved: unknown) => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return initialValue;
      const saved: unknown = JSON.parse(raw);
      return migrate ? migrate(saved) : (saved as T);
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore write failures (private mode, quota, etc.)
    }
  }, [key, value]);

  return [value, setValue] as const;
}
