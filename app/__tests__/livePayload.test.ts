import { livePayload } from '../src/food/livePayload';
import type { Order } from '../src/shared/types';

const T0 = Date.UTC(2026, 11, 12, 17, 0, 0);

function order(patch: Partial<Order>): Order {
  return {
    id: 'o1',
    code: 'PC-104',
    vendorId: 'smash-lab',
    vendorName: 'Patty Club',
    deviceId: 'tel-1',
    customerName: 'Participant',
    lines: [{ itemId: 'smash-lab-1', name: 'Classic Smash', qty: 1, price: 4800 }],
    total: 4800,
    status: 'preparing',
    etaMin: 9,
    etaMaxMin: 12,
    etaAt: T0 + 9 * 60_000,
    etaReason: null,
    etaUpdatedAt: T0,
    lockerId: null,
    lockerNo: null,
    loading: false,
    flagged: false,
    flagReason: null,
    isSim: false,
    createdAt: T0,
    acceptedAt: T0 + 20_000,
    preparingAt: T0 + 40_000,
    readyAt: null,
    inLockerAt: null,
    pickedUpAt: null,
    closedAt: null,
    expiresAt: null,
    ...patch,
  };
}

test('fără comandă activă, activitatea se închide', () => {
  expect(livePayload(undefined, { lang: 'ro', serverOffset: 0 })).toEqual({ phase: 'none' });
});

test('în bucătărie: numărătoarea merge până la ora estimată, pe ceasul telefonului', () => {
  const p = livePayload(order({}), { lang: 'ro', serverOffset: 5_000 });
  expect(p.phase).toBe('kitchen');
  expect(p.title).toBe('Gata în');
  expect(p.lateTitle).toBe('Aproape gata');
  expect(p.detail).toBe('Se pregătește · Patty Club');
  // Serverul e cu 5 s înainte: scădem diferența.
  expect(p.startAt).toBe(T0 - 5_000);
  expect(p.endAt).toBe(T0 + 9 * 60_000 - 5_000);
});

test('când intră în locker, scrie ușa înainte să ajungă acolo', () => {
  const p = livePayload(order({ status: 'ready', lockerId: 'A1', lockerNo: 27 }), { lang: 'ro', serverOffset: 0 });
  expect(p.phase).toBe('kitchen');
  expect(p.detail).toBe('Ajunge în lockerul 27 · Patty Club');
});

test('în locker: numărul ușii și cât mai ai s-o ridici', () => {
  const inAt = T0 + 10 * 60_000;
  const p = livePayload(order({ status: 'in_locker', lockerId: 'A1', lockerNo: 27, inLockerAt: inAt, expiresAt: inAt + 3_600_000, etaAt: null }), {
    lang: 'en',
    serverOffset: 0,
  });
  expect(p.phase).toBe('locker');
  expect(p.lockerNo).toBe(27);
  expect(p.title).toBe('Waiting in locker');
  expect(p.detail).toMatch(/^Pick up by \d\d:\d\d · /);
  expect(p.endAt! - p.startAt!).toBe(3_600_000);
});

test('ridicată: starea finală, fără numărătoare', () => {
  const p = livePayload(order({ status: 'picked_up', pickedUpAt: T0 + 20 * 60_000 }), { lang: 'ro', serverOffset: 0 });
  expect(p).toMatchObject({ phase: 'done', title: 'Poftă bună!', detail: 'Ai ridicat comanda de la Patty Club' });
  expect(p.endAt).toBeUndefined();
});

test('anulată sau respinsă: activitatea dispare', () => {
  expect(livePayload(order({ status: 'cancelled' }), { lang: 'ro', serverOffset: 0 }).phase).toBe('failed');
  expect(livePayload(order({ status: 'rejected' }), { lang: 'ro', serverOffset: 0 }).phase).toBe('failed');
});
