import { useEffect, useState, useSyncExternalStore } from 'react';
import { serverNow } from './api';

/** Ceasul serverului, actualizat periodic (pentru „acum 2 min” și numărători). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
  );
}

export type Layout = 'phone' | 'tablet' | 'desktop';

export function useLayout(): Layout {
  const desktop = useMedia('(min-width: 1100px)');
  const tablet = useMedia('(min-width: 640px)');
  return desktop ? 'desktop' : tablet ? 'tablet' : 'phone';
}

export function useLocalStorage<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  const set = (v: T) => {
    setValue(v);
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {
      // stocarea poate lipsi (navigare privată); rămâne doar în memorie
    }
  };
  return [value, set];
}
