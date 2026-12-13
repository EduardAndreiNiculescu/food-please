import { formatLei } from '../shared/types';

export { formatLei };

/** 2200, 5600 -> „22–56 lei”. */
export function priceRange(min: number, max: number): string {
  if (min === max) return formatLei(min);
  return `${formatLei(min).replace(' lei', '')}–${formatLei(max)}`;
}

export function minutes(min: number | null | undefined): string {
  if (min === null || min === undefined) return '–';
  return `~${Math.max(1, Math.round(min))} min`;
}

export function timeAgo(ts: number, now: number): string {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 45) return 'acum';
  const m = Math.round(s / 60);
  if (m < 60) return `acum ${m} min`;
  const h = Math.floor(m / 60);
  return `acum ${h} h ${m % 60} min`;
}

export function hhmm(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function countdown(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
