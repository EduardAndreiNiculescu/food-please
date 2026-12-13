// Regulile comenzii: ce tranziții sunt permise și când pleacă notificările.
import type { Lang, NotifyKind, OrderStatus } from '../../../shared/types.ts';
import { MIN } from './eta.ts';

export type Action = 'accept' | 'reject' | 'start' | 'ready' | 'loaded' | 'pickup' | 'cancel' | 'expire';

export const TRANSITIONS: Record<Action, { from: readonly OrderStatus[]; to: OrderStatus }> = {
  accept: { from: ['placed'], to: 'accepted' },
  reject: { from: ['placed', 'accepted'], to: 'rejected' },
  start: { from: ['accepted'], to: 'preparing' },
  ready: { from: ['preparing'], to: 'ready' },
  loaded: { from: ['ready'], to: 'in_locker' },
  pickup: { from: ['in_locker'], to: 'picked_up' },
  cancel: { from: ['placed'], to: 'cancelled' },
  expire: { from: ['in_locker'], to: 'expired' },
};

export function canTransition(action: Action, from: OrderStatus): boolean {
  return TRANSITIONS[action].from.includes(from);
}

export const PICKUP_WINDOW_MIN = 60;
export const EXPIRING_WARN_MIN = 50;
export const TEN_MIN = 10;
/** Sub pragul ăsta, la acceptare, notificarea de 10 minute nu mai are sens. */
export const TEN_SKIP_BELOW_MIN = 12;
export const DELAY_THRESHOLD_MIN = 5;

export interface NotifyState {
  status: OrderStatus;
  etaAt: number | null;
  inLockerAt: number | null;
  notif10At: number | null;
  notifDelayAt: number | null;
  notifExpiringAt: number | null;
  etaAtAtTen: number | null;
}

/** Ce notificări sunt scadente acum. „ready” pleacă direct la intrarea în locker, nu de aici. */
export function dueNotifications(o: NotifyState, now: number): NotifyKind[] {
  const due: NotifyKind[] = [];
  const kitchen = o.status === 'accepted' || o.status === 'preparing' || o.status === 'ready';
  if (kitchen && o.notif10At === null && o.etaAt !== null && o.etaAt - now <= TEN_MIN * MIN) due.push('ten');
  if (
    kitchen &&
    o.notif10At !== null &&
    o.notif10At > 0 &&
    o.notifDelayAt === null &&
    o.etaAt !== null &&
    o.etaAtAtTen !== null &&
    o.etaAt - o.etaAtAtTen >= DELAY_THRESHOLD_MIN * MIN
  ) {
    due.push('delay');
  }
  if (
    o.status === 'in_locker' &&
    o.inLockerAt !== null &&
    o.notifExpiringAt === null &&
    now - o.inLockerAt >= EXPIRING_WARN_MIN * MIN
  ) {
    due.push('expiring');
  }
  return due;
}

/** La acceptare: dacă e gata oricum în mai puțin de 12 minute, sărim peste notificarea de 10. */
export function skipTenAtAccept(etaAt: number | null, now: number): boolean {
  return etaAt !== null && etaAt - now <= TEN_SKIP_BELOW_MIN * MIN;
}

export interface NotifyText {
  title: string;
  body: string;
}

export function notifyText(
  kind: NotifyKind,
  lang: Lang,
  ctx: { vendor: string; locker: string | null; etaMin: number | null },
): NotifyText {
  const locker = ctx.locker ?? '';
  const eta = Math.max(1, Math.round(ctx.etaMin ?? 0));
  if (lang === 'en') {
    switch (kind) {
      case 'ten':
        return { title: `${ctx.vendor} · ready in ~10 min`, body: 'Finish the song and head to the lockers.' };
      case 'ready':
        return { title: `Your order is in locker ${locker}`, body: 'You have 60 minutes. Open it from the app.' };
      case 'delay':
        return { title: `${ctx.vendor} needs a bit longer`, body: `Now ready in ~${eta} min.` };
      case 'expiring':
        return { title: '10 minutes left', body: `Pick up your order from locker ${locker}.` };
    }
  }
  switch (kind) {
    case 'ten':
      return { title: `${ctx.vendor} · gata în ~10 min`, body: 'Termină piesa și pornește spre lockere.' };
    case 'ready':
      return { title: `Comanda ta e în lockerul ${locker}`, body: 'Ai 60 de minute s-o ridici. Deschide-l din aplicație.' };
    case 'delay':
      return { title: `${ctx.vendor} mai are puțin`, body: `Acum e gata în ~${eta} min.` };
    case 'expiring':
      return { title: 'Mai ai 10 minute', body: `Ridică-ți comanda din lockerul ${locker}.` };
  }
}
