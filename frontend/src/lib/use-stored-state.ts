'use client';

import { useEffect, useState } from 'react';

/**
 * useState that is saved in localStorage under `key`. Returns [value, setValue, loaded].
 * Switching `key` (for example when the demo role changes) loads that key's value and never
 * overwrites it with the previous key's data. Replace with real API calls once the backend exists.
 */
export function useStoredState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    let next = initial;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        const plain = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v);
        next = plain(initial) && plain(parsed) ? ({ ...initial, ...parsed } as T) : (parsed as T);
      }
    } catch { /* corrupted or unavailable: use the default */ }
    setValue(next);
    setLoadedKey(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (loadedKey !== key) return;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  }, [value, loadedKey, key]);

  return [value, setValue, loadedKey === key] as const;
}