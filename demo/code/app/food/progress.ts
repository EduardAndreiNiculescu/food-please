// Unde e o comandă, într-o singură formă: o folosesc bara de jos (dock), ecranul comenzii și Live Activity.
import type { Order } from '../shared/types';

export type Phase = 'kitchen' | 'locker' | 'done' | 'failed';

export function phaseOf(o: Order): Phase {
  switch (o.status) {
    case 'placed':
    case 'accepted':
    case 'preparing':
    case 'ready':
      return 'kitchen';
    case 'in_locker':
      return 'locker';
    case 'picked_up':
      return 'done';
    default:
      return 'failed';
  }
}

/** Numărul ușii afișat clientului. Comenzile salvate înainte de numerele de ușă au doar lockerId. */
export function doorOf(o: Order): string | null {
  return typeof o.lockerNo === 'number' ? String(o.lockerNo) : o.lockerId;
}

/** Ora estimată la care e în locker; dacă serverul n-a dat-o încă, din minutele estimate. */
export function etaAtOf(o: Order): number {
  return o.etaAt ?? o.createdAt + (o.etaMin ?? 10) * 60_000;
}

/** Cât s-a umplut bara: în bucătărie, timpul scurs din estimare; în locker, plină. */
export function fractionOf(o: Order, now: number): number {
  const phase = phaseOf(o);
  if (phase === 'locker' || phase === 'done') return 1;
  if (phase === 'failed') return 0;
  if (o.status === 'placed') return 0.04;
  const total = Math.max(60_000, etaAtOf(o) - o.createdAt);
  return Math.min(0.97, Math.max(0.06, (now - o.createdAt) / total));
}
