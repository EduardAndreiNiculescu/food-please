// Creierul de estimare: o coadă simulată per stand, calibrată din erorile reale.
// Funcții pure, fără bază de date, ca să le folosească și serverul, și simulatorul.
import type { OrderStatus, StageSet } from '../../../shared/types.ts';

export const MIN = 60_000;

export interface EtaVendor {
  stations: number;
  /** Viteza învățată: 1 = exact cât declară standul, 1.3 = cu 30% mai lent. */
  speed: number;
  acceptMin: number;
  loadMin: number;
  pausedUntil: number | null;
}

export interface EtaOrder {
  id: string;
  status: OrderStatus;
  createdAt: number;
  acceptedAt: number | null;
  preparingAt: number | null;
  readyAt: number | null;
  /** Durata declarată a coșului, înainte de viteza standului (minute). */
  baseMin: number;
}

export interface Slot {
  /** Când estimăm că ajunge în locker. */
  lockerAt: number;
  /** Câte comenzi sunt în fața ei. */
  ahead: number;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Produsul cel mai lung + ~45 s pentru fiecare bucată în plus (o parte se face în paralel). */
export function basketBaseMin(lines: readonly { prepMin: number; qty: number }[]): number {
  if (lines.length === 0) return 0;
  const units = lines.reduce((s, l) => s + l.qty, 0);
  const longest = Math.max(...lines.map((l) => l.prepMin));
  return longest + 0.75 * Math.max(0, Math.min(units, 12) - 1);
}

const statusRank = (s: OrderStatus) => (s === 'preparing' ? 0 : s === 'accepted' ? 1 : 2);
const queueTime = (o: EtaOrder) => o.preparingAt ?? o.acceptedAt ?? o.createdAt;

/**
 * Pune comenzile standului pe posturi, în ordinea sosirii, și află când ajunge fiecare în locker.
 * `extra` = o comandă ipotetică plasată acum (pentru „dacă comanzi acum”).
 */
export function schedule(
  v: EtaVendor,
  orders: readonly EtaOrder[],
  now: number,
  extra?: { id: string; baseMin: number },
): Map<string, Slot> {
  const stations = Math.max(1, Math.round(v.stations));
  const free = new Array<number>(stations).fill(now);
  const pauseEnd = v.pausedUntil && v.pausedUntil > now ? v.pausedUntil : now;
  const out = new Map<string, Slot>();
  const earliestStation = () => {
    let best = 0;
    for (let k = 1; k < free.length; k++) if (free[k] < free[best]) best = k;
    return best;
  };

  for (const o of orders) {
    if (o.status !== 'ready') continue;
    const lockerAt = Math.max(now + 0.25 * MIN, (o.readyAt ?? now) + v.loadMin * MIN);
    out.set(o.id, { lockerAt, ahead: 0 });
  }

  const kitchen = orders
    .filter((o) => o.status === 'preparing' || o.status === 'accepted' || o.status === 'placed')
    .sort((a, b) => statusRank(a.status) - statusRank(b.status) || queueTime(a) - queueTime(b));

  let ahead = 0;
  for (const o of kitchen) {
    const dur = Math.max(0.5, o.baseMin * v.speed) * MIN;
    const i = earliestStation();
    let end: number;
    if (o.status === 'preparing') {
      const start = o.preparingAt ?? now;
      end = Math.max(now + 0.5 * MIN, start + dur);
      free[i] = Math.max(free[i], end);
    } else {
      const ready = o.status === 'placed' ? Math.max(now, o.createdAt + v.acceptMin * MIN) : now;
      const start = Math.max(free[i], ready, pauseEnd);
      end = start + dur;
      free[i] = end;
    }
    out.set(o.id, { lockerAt: end + v.loadMin * MIN, ahead });
    ahead++;
  }

  if (extra) {
    const i = earliestStation();
    const start = Math.max(free[i], now + v.acceptMin * MIN, pauseEnd);
    const end = start + Math.max(0.5, extra.baseMin * v.speed) * MIN;
    out.set(extra.id, { lockerAt: end + v.loadMin * MIN, ahead });
  }
  return out;
}

export interface ErrStats {
  n: number;
  median: number;
  q90: number;
}

export function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** Erorile = real − estimat, în minute (pozitiv = a întârziat). */
export function errStats(errors: readonly number[]): ErrStats {
  const s = [...errors].sort((a, b) => a - b);
  return { n: s.length, median: quantile(s, 0.5), q90: quantile(s, 0.9) };
}

/** Din estimarea brută a cozii scoate P50 (ce vede clientul) și P90 (ce vede panoul). */
export function calibrate(rawMin: number, st: ErrStats): { p50: number; p90: number } {
  const raw = Math.max(0, rawMin);
  if (st.n < 5) {
    const p50 = Math.max(0.5, raw);
    return { p50, p90: Math.max(p50 + 1, raw * 1.3 + 1) };
  }
  const w = clamp(raw / 10, 0.2, 1);
  const p50 = Math.max(0.5, raw + clamp(st.median, -4, 8) * w);
  const spread = Math.max(1, st.q90 - st.median) * Math.max(0.4, w);
  return { p50, p90: p50 + spread };
}

export const ALPHA = 0.2;
export const ewma = (prev: number, observed: number, alpha = ALPHA) => prev + alpha * (observed - prev);

export interface Wave {
  set: StageSet;
  /** Minute până se termină setul (negativ = s-a terminat deja și valul e în desfășurare). */
  inMin: number;
  factor: number;
}

/** Valul de după concert: un set care se termină în următoarele 30 de minute sau s-a terminat de curând. */
export function nextWave(sets: readonly StageSet[], now: number, horizonMin = 30): Wave | null {
  let best: Wave | null = null;
  for (const set of sets) {
    const inMin = (set.endsAt - now) / MIN;
    if (inMin < -12 || inMin > horizonMin) continue;
    const factor = set.headliner ? 1.8 : 1.35;
    if (!best || inMin < best.inMin || (best.inMin < 0 && inMin >= 0 && factor > best.factor)) {
      best = { set, inMin, factor };
    }
  }
  return best;
}

/** Cât de mult cresc sosirile la un moment dat (pentru simulator și pentru panoul organizatorului). */
export function arrivalMultiplier(sets: readonly StageSet[], t: number): number {
  let m = 1;
  for (const set of sets) {
    const after = (t - set.endsAt) / MIN;
    if (after >= 0 && after < 12) m = Math.max(m, set.headliner ? 4 : 2);
  }
  return m;
}

export function speedReason(speed: number): string {
  if (speed >= 1.12) return `ritm ${speed.toFixed(1).replace('.', ',')}× mai lent decât declară`;
  if (speed <= 0.88) return `ritm mai rapid decât declară`;
  return 'ritm normal';
}
