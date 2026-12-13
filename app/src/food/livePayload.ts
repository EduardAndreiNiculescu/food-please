// Ce arătăm în Live Activity pentru o comandă. Funcție pură (fără store), ca s-o putem testa.
import { LOCKER_ZONE } from '../shared/seed';
import type { Lang, Order } from '../shared/types';
import { hhmm } from './format';
import { doorOf, etaAtOf, phaseOf } from './progress';
import { STRINGS } from './strings';

/** Ce primește NibiruNative.liveActivity (vezi LivePayload în NibiruNative.swift). Timpii: ms, ceasul telefonului. */
export interface LivePayload {
  phase: 'kitchen' | 'locker' | 'done' | 'failed' | 'none';
  orderId?: string;
  vendorName?: string;
  code?: string;
  title?: string;
  lateTitle?: string;
  detail?: string;
  startAt?: number;
  endAt?: number;
  lockerNo?: number | null;
}

export function livePayload(o: Order | undefined, s: { lang: Lang; serverOffset: number }): LivePayload {
  if (!o) return { phase: 'none' };
  const t = STRINGS[s.lang];
  // Serverul dă timpii pe ceasul lui; iOS numără pe ceasul telefonului.
  const local = (ts: number) => ts - s.serverOffset;
  const base = { orderId: o.id, vendorName: o.vendorName, code: o.code };
  const door = doorOf(o);
  switch (phaseOf(o)) {
    case 'kitchen':
      return {
        ...base,
        phase: 'kitchen',
        title: t.la.readyIn,
        lateTitle: t.la.late,
        detail: o.status === 'ready' && door ? `${t.goingTo(door)} · ${o.vendorName}` : `${t.status[o.status]} · ${o.vendorName}`,
        startAt: local(o.createdAt),
        endAt: local(etaAtOf(o)),
        lockerNo: null,
      };
    case 'locker': {
      const from = o.inLockerAt ?? o.readyAt ?? o.createdAt;
      const until = o.expiresAt ?? from + 60 * 60_000;
      return {
        ...base,
        phase: 'locker',
        title: t.la.waiting,
        lateTitle: t.la.waiting,
        detail: `${t.pickUntil(hhmm(until))} · ${LOCKER_ZONE.name}`,
        startAt: local(from),
        endAt: local(until),
        lockerNo: typeof o.lockerNo === 'number' ? o.lockerNo : null,
      };
    }
    case 'done':
      return { ...base, phase: 'done', title: t.la.done, lateTitle: t.la.done, detail: t.la.pickedFrom(o.vendorName) };
    default:
      return { ...base, phase: 'failed' };
  }
}
