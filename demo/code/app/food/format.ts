import { formatLei } from '../shared/types';

export { formatLei };

export function priceRange(min: number, max: number): string {
  if (min === max) return formatLei(min);
  return `${formatLei(min).replace(' lei', '')}–${formatLei(max)}`;
}

/** Minute rămase, rotunjite, niciodată sub 1. */
export function mins(ms: number): number {
  return Math.max(1, Math.round(ms / 60_000));
}

export function countdown(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function hhmm(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function uid(): string {
  const r = () => Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${r()}${r()}`;
}
