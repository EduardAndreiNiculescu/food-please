import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MIN, basketBaseMin, calibrate, errStats, nextWave, schedule, type EtaOrder } from '../src/engine/eta.ts';
import { nextBand, rankVendors, type BandMemo } from '../src/engine/ranking.ts';
import { canTransition, dueNotifications, skipTenAtAccept } from '../src/engine/rules.ts';
import { runBenchmark } from '../src/engine/sim.ts';
import { parseIncidentRules } from '../src/services/llm.ts';

const vendor = { stations: 2, speed: 1, acceptMin: 0.5, loadMin: 1, pausedUntil: null };
const order = (id: string, status: EtaOrder['status'], t: Partial<EtaOrder> = {}): EtaOrder => ({
  id,
  status,
  createdAt: 0,
  acceptedAt: 0,
  preparingAt: null,
  readyAt: null,
  baseMin: 5,
  ...t,
});

describe('estimarea', () => {
  it('durata coșului: produsul cel mai lung + 45 s pe bucată în plus', () => {
    assert.equal(basketBaseMin([{ prepMin: 6, qty: 1 }]), 6);
    assert.equal(basketBaseMin([{ prepMin: 6, qty: 1 }, { prepMin: 2, qty: 2 }]), 6 + 0.75 * 2);
    assert.equal(basketBaseMin([]), 0);
  });

  it('a treia comandă așteaptă un post liber', () => {
    const now = 10 * MIN;
    const slots = schedule(vendor, [order('a', 'accepted'), order('b', 'accepted'), order('c', 'accepted')], now);
    const mins = (id: string) => (slots.get(id)!.lockerAt - now) / MIN;
    assert.equal(mins('a'), 6);
    assert.equal(mins('b'), 6);
    assert.equal(mins('c'), 11);
    assert.equal(slots.get('c')!.ahead, 2);
  });

  it('comanda în preparare ocupă postul până termină', () => {
    const now = 10 * MIN;
    const slots = schedule(vendor, [order('p', 'preparing', { preparingAt: now - 3 * MIN })], now, { id: 'q', baseMin: 5 });
    assert.equal((slots.get('p')!.lockerAt - now) / MIN, 3);
    assert.equal((slots.get('q')!.lockerAt - now) / MIN, 6.5);
  });

  it('comanda gata ajunge în locker după timpul de încărcare', () => {
    const now = 10 * MIN;
    const slots = schedule(vendor, [order('r', 'ready', { readyAt: now - 0.5 * MIN })], now);
    assert.equal((slots.get('r')!.lockerAt - now) / MIN, 0.5);
  });

  it('pauza standului întârzie comenzile noi', () => {
    const now = 0;
    const slots = schedule({ ...vendor, pausedUntil: 10 * MIN }, [], now, { id: 'q', baseMin: 5 });
    assert.equal(slots.get('q')!.lockerAt / MIN, 16);
  });

  it('calibrarea: puține date → interval prudent; multe întârzieri → P50 crește', () => {
    const few = calibrate(10, errStats([1, 2]));
    assert.equal(few.p50, 10);
    assert.ok(few.p90 >= 13);
    const late = calibrate(10, errStats([3, 3, 3, 4, 4, 5, 5, 6]));
    assert.ok(late.p50 > 12 && late.p50 < 15);
    assert.ok(late.p90 > late.p50);
  });

  it('valul de după concert', () => {
    const sets = [{ id: 1, stage: 'Mare', artist: 'X', startsAt: 0, endsAt: 20 * MIN, headliner: true }];
    assert.equal(nextWave(sets, 0)?.factor, 1.8);
    assert.equal(nextWave(sets, -40 * MIN), null);
  });
});

describe('ordonarea dinamică', () => {
  const items = [
    { id: 'lent', available: true, promoted: false, etaMin: 20, orders15: 9, fixedOrder: 0 },
    { id: 'rapid', available: true, promoted: false, etaMin: 4, orders15: 2, fixedOrder: 1 },
    { id: 'promovat', available: true, promoted: true, etaMin: 15, orders15: 5, fixedOrder: 2 },
    { id: 'inchis', available: false, promoted: false, etaMin: 1, orders15: 0, fixedOrder: 3 },
  ];

  it('PROMOVAT primul, apoi cel mai rapid, jos cei închiși', () => {
    assert.deepEqual(rankVendors(items, new Map(), true).ids, ['promovat', 'rapid', 'lent', 'inchis']);
  });

  it('lista fixă păstrează ordinea inițială', () => {
    assert.deepEqual(rankVendors(items, new Map(), false).ids, ['promovat', 'lent', 'rapid', 'inchis']);
  });

  it('promovatul închis nu mai stă sus', () => {
    const closed = items.map((i) => (i.id === 'promovat' ? { ...i, available: false } : i));
    assert.equal(rankVendors(closed, new Map(), true).ids[0], 'rapid');
  });

  it('standul la limită stă sub cele libere și deasupra celor închise', () => {
    const list = items.map((i) => (i.id === 'rapid' ? { ...i, available: false, full: true } : i));
    assert.deepEqual(rankVendors(list, new Map(), true).ids, ['promovat', 'lent', 'rapid', 'inchis']);
  });

  it('banda se schimbă doar după două confirmări', () => {
    let m: BandMemo = nextBand(undefined, 4);
    assert.equal(m.band, 1);
    m = nextBand(m, 10);
    assert.equal(m.band, 1);
    m = nextBand(m, 10);
    assert.equal(m.band, 3);
    m = nextBand(m, 4);
    m = nextBand(m, 10);
    assert.equal(m.band, 3, 'o singură citire diferită nu mută standul');
  });
});

describe('regulile comenzii', () => {
  it('tranzițiile permise', () => {
    assert.ok(canTransition('accept', 'placed'));
    assert.ok(!canTransition('accept', 'preparing'));
    assert.ok(canTransition('reject', 'accepted'));
    assert.ok(!canTransition('cancel', 'accepted'));
    assert.ok(canTransition('loaded', 'ready'));
    assert.ok(!canTransition('pickup', 'ready'));
  });

  it('notificarea de 10 minute, întârzierea și „mai ai 10 minute”', () => {
    const base = { inLockerAt: null, notif10At: null, notifDelayAt: null, notifExpiringAt: null, etaAtAtTen: null };
    assert.deepEqual(dueNotifications({ ...base, status: 'preparing', etaAt: 9 * MIN }, 0), ['ten']);
    assert.deepEqual(dueNotifications({ ...base, status: 'preparing', etaAt: 11 * MIN }, 0), []);
    assert.deepEqual(dueNotifications({ ...base, status: 'placed', etaAt: 5 * MIN }, 0), []);
    assert.deepEqual(dueNotifications({ ...base, status: 'preparing', etaAt: 16 * MIN, notif10At: 1, etaAtAtTen: 10 * MIN }, 0), ['delay']);
    assert.deepEqual(dueNotifications({ ...base, status: 'preparing', etaAt: 16 * MIN, notif10At: 0, etaAtAtTen: 10 * MIN }, 0), []);
    assert.deepEqual(dueNotifications({ ...base, status: 'in_locker', etaAt: null, inLockerAt: 0 }, 51 * MIN), ['expiring']);
    assert.ok(skipTenAtAccept(11 * MIN, 0));
    assert.ok(!skipTenAtAccept(15 * MIN, 0));
  });

  it('incidentele scrise liber, fără LLM', () => {
    assert.deepEqual(parseIncidentRules('ne-a picat un grătar pentru 20 de minute').delta, -1);
    assert.equal(parseIncidentRules('ne-a picat un grătar pentru 20 de minute').minutes, 20);
    assert.equal(parseIncidentRules('au plecat două persoane').delta, -2);
    assert.equal(parseIncidentRules('am reparat plita').delta, 1);
    assert.equal(parseIncidentRules('totul e bine').delta, 0);
  });
});

describe('simulatorul', () => {
  it('e determinist, iar AI-ul cu lista dinamică bate varianta fără AI', () => {
    const a = runBenchmark({ seed: 2026, baseRatePerMin: 1.2 });
    const b = runBenchmark({ seed: 2026, baseRatePerMin: 1.2 });
    assert.deepEqual(
      a.runs.map((r) => [r.orders, r.meanAbsErr, r.waitP95]),
      b.runs.map((r) => [r.orders, r.meanAbsErr, r.waitP95]),
    );
    const baseline = a.runs[0];
    const full = a.runs[2];
    assert.ok(full.meanAbsErr < baseline.meanAbsErr, `eroare ${full.meanAbsErr} < ${baseline.meanAbsErr}`);
    assert.ok(full.waitP95 < baseline.waitP95, `P95 ${full.waitP95} < ${baseline.waitP95}`);
    assert.ok(full.lost < baseline.lost, `pierdute ${full.lost} < ${baseline.lost}`);
  });
});
