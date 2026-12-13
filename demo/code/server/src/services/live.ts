// Estimările live: recalculează ETA-urile pe stand, ordinea din aplicație și „dacă comanzi acum”.
import {
  CATEGORY_GROUP,
  loadLevel,
  roundMin,
  type Quote,
  type StageSet,
  type VendorLive,
} from '../../../shared/types.ts';
import { clock } from '../clock.ts';
import {
  MIN,
  basketBaseMin,
  calibrate,
  clamp,
  errStats,
  ewma,
  nextWave,
  schedule,
  speedReason,
  type EtaOrder,
  type EtaVendor,
} from '../engine/eta.ts';
import { rankVendors, type BandMemo } from '../engine/ranking.ts';
import {
  activeCount,
  isAvailable,
  itemsByIds,
  menu,
  order as loadOrder,
  orderRows,
  recentErrors,
  stageSets,
  toVendor,
  vendorRow,
  vendorRows,
  type OrderRow,
  type VendorRow,
} from '../repo.ts';
import { getFlags, type Ctx } from './context.ts';

interface VendorQuote {
  p50: number;
  p90: number;
  queue: number;
  ahead: number;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

export class Live {
  private ctx: Ctx;
  private memo = new Map<string, BandMemo>();
  private quotes = new Map<string, VendorQuote>();
  private typical = new Map<string, number>();
  private rerankTimer: NodeJS.Timeout | null = null;
  private lastVendorsJson = '';
  vendors: VendorLive[] = [];
  sets: StageSet[] = [];

  constructor(ctx: Ctx) {
    this.ctx = ctx;
  }

  stop(): void {
    if (this.rerankTimer) clearTimeout(this.rerankTimer);
    this.rerankTimer = null;
  }

  reset(): void {
    this.memo.clear();
    this.quotes.clear();
    this.typical.clear();
    this.lastVendorsJson = '';
  }

  params(v: VendorRow): EtaVendor {
    return {
      stations: v.stations,
      speed: v.speed,
      acceptMin: v.accept_min,
      loadMin: v.load_min,
      pausedUntil: v.paused_until,
    };
  }

  private typicalBase(vendorId: string): number {
    let base = this.typical.get(vendorId);
    if (base === undefined) {
      const items = menu(this.ctx.db, vendorId).filter((i) => i.prepMin >= 2);
      const popular = items.find((i) => i.popular) ?? items[Math.floor(items.length / 2)];
      base = (popular?.prepMin ?? 5) + 0.75;
      this.typical.set(vendorId, base);
    }
    return base;
  }

  private kitchenRows(vendorId: string): OrderRow[] {
    return orderRows(this.ctx.db, "o.vendor_id = ? AND o.status IN ('placed','accepted','preparing','ready')", vendorId);
  }

  /** Recalculează ETA-ul fiecărei comenzi din bucătăria standului și trimite ce s-a schimbat. */
  recomputeVendor(vendorId: string): void {
    const { db, emit } = this.ctx;
    const now = clock.now();
    const v = vendorRow(db, vendorId);
    if (!v) return;
    const rows = this.kitchenRows(vendorId);
    const etaOrders: EtaOrder[] = rows.map((r) => ({
      id: r.id,
      status: r.status,
      createdAt: r.created_at,
      acceptedAt: r.accepted_at,
      preparingAt: r.preparing_at,
      readyAt: r.ready_at,
      baseMin: r.base_min,
    }));
    const params = this.params(v);
    const slots = schedule(params, etaOrders, now, { id: '__quote', baseMin: this.typicalBase(vendorId) });
    const st = errStats(recentErrors(db, vendorId));
    const paused = v.paused_until !== null && v.paused_until > now;
    const changed: string[] = [];

    for (const r of rows) {
      const slot = slots.get(r.id)!;
      const { p50, p90 } = calibrate((slot.lockerAt - now) / MIN, st);
      const etaAt = Math.round(now + p50 * MIN);
      const reason = this.reason(slot.ahead, v, paused);
      const moved = r.eta_at === null || Math.abs(etaAt - r.eta_at) > 20_000 || Math.abs((r.eta_p90 ?? 0) - p90) > 0.5;
      if (moved || r.eta_reason !== reason) {
        db.run(
          `UPDATE orders SET eta_p50 = ?, eta_p90 = ?, eta_at = ?, eta_reason = ?, eta_updated_at = ?,
             eta_first_at = COALESCE(eta_first_at, ?), eta_raw_first_at = COALESCE(eta_raw_first_at, ?) WHERE id = ?`,
          r1(p50), r1(p90), etaAt, reason, now, etaAt, Math.round(slot.lockerAt), r.id,
        );
        changed.push(r.id);
      }
    }

    const q = slots.get('__quote')!;
    const qc = calibrate((q.lockerAt - now) / MIN, st);
    this.quotes.set(vendorId, { p50: qc.p50, p90: qc.p90, queue: rows.length, ahead: q.ahead });

    for (const id of changed) {
      const o = loadOrder(db, id);
      if (o) emit.order(o);
    }
  }

  recomputeAll(): void {
    for (const v of vendorRows(this.ctx.db)) this.recomputeVendor(v.id);
    this.rerank();
  }

  private reason(ahead: number, v: VendorRow, paused: boolean): string {
    const parts = [
      ahead === 0 ? 'prima la rând' : `${ahead} ${ahead === 1 ? 'comandă' : 'comenzi'} înainte`,
      `${v.stations} ${v.stations === 1 ? 'post' : 'posturi'}`,
      speedReason(v.speed),
    ];
    if (paused) parts.push('standul e în pauză');
    return parts.join(' · ');
  }

  /** Programează o reordonare în curând (mai multe evenimente apropiate → una singură). */
  scheduleRerank(delayMs = 800): void {
    if (this.rerankTimer) return;
    this.rerankTimer = setTimeout(() => {
      this.rerankTimer = null;
      this.rerank();
    }, delayMs);
  }

  rerank(force = false): VendorLive[] {
    const { db, emit } = this.ctx;
    const now = clock.now();
    const flags = getFlags(db);
    const rows = vendorRows(db);
    this.sets = stageSets(db);
    const wave = nextWave(this.sets, now);
    const counts = new Map(
      db
        .all<{ vendor_id: string; n: number }>('SELECT vendor_id, COUNT(*) AS n FROM orders WHERE created_at > ? GROUP BY vendor_id', now - 15 * MIN)
        .map((r) => [r.vendor_id, r.n]),
    );
    for (const v of rows) if (!this.quotes.has(v.id)) this.recomputeVendor(v.id);

    const vendors = rows.map((v) => toVendor(v, now));
    const active = new Map(rows.map((v) => [v.id, activeCount(db, v.id)]));
    const isFull = (v: VendorRow) => isAvailable(v, now) && active.get(v.id)! >= v.max_active;
    const result = rankVendors(
      rows.map((v, i) => ({
        id: v.id,
        available: isAvailable(v, now) && !isFull(v),
        full: isFull(v),
        promoted: vendors[i].promoted,
        etaMin: this.quotes.get(v.id)?.p50 ?? 0,
        orders15: counts.get(v.id) ?? 0,
        fixedOrder: v.fixed_order,
      })),
      this.memo,
      flags.dynamicRanking,
    );
    this.memo = result.memo;

    const byId = new Map(rows.map((v, i) => [v.id, { row: v, vendor: vendors[i] }]));
    const recent = (id: string) => {
      const n = counts.get(id) ?? 0;
      return `${n} ${n === 1 ? 'comandă' : 'comenzi'} în 15 min`;
    };
    this.vendors = result.ids.map((id, rank) => {
      const { row, vendor } = byId.get(id)!;
      const q = this.quotes.get(id) ?? { p50: 0, p90: 1, queue: 0, ahead: 0 };
      const queue = active.get(id) ?? 0;
      const full = isFull(row);
      const available = isAvailable(row, now) && !full;
      const etaMin = roundMin(q.p50);
      let reason: string;
      if (full) {
        reason = `limită atinsă · ${queue}/${row.max_active} comenzi active`;
      } else if (!available) {
        reason = vendor.pausedUntil ? `în pauză până la ${hhmm(vendor.pausedUntil)}` : 'închis';
      } else if (id === result.promotedId) {
        reason = `slot promovat · ${queue} în lucru · ${recent(id)}`;
      } else if (!flags.dynamicRanking) {
        reason = `listă fixă · ~${etaMin} min · ${queue} în lucru`;
      } else {
        const band = result.memo.get(id)?.band ?? 0;
        reason = `banda ${band * 3}–${band * 3 + 3} min · ${queue} în lucru · ${recent(id)}`;
      }
      return {
        ...vendor,
        rank,
        etaMin,
        etaMaxMin: roundMin(q.p90),
        level: loadLevel(q.p50),
        queue,
        orders15: counts.get(id) ?? 0,
        available,
        full,
        reason,
        surge: wave && wave.inMin >= -12 ? { inMin: Math.round(wave.inMin), artist: wave.set.artist, stage: wave.set.stage, factor: wave.factor } : null,
        learnedSpeed: r1(row.speed),
      };
    });

    const json = JSON.stringify(this.vendors);
    if (force || json !== this.lastVendorsJson) {
      this.lastVendorsJson = json;
      emit.vendors(this.vendors);
    }
    return this.vendors;
  }

  quote(vendorId: string, lines: { itemId: string; qty: number }[]): Quote {
    const { db } = this.ctx;
    const now = clock.now();
    const v = vendorRow(db, vendorId);
    if (!v) throw new Error('vendor');
    const items = itemsByIds(db, lines.map((l) => l.itemId));
    const basket = lines
      .map((l) => ({ prepMin: items.get(l.itemId)?.prepMin ?? 0, qty: l.qty }))
      .filter((l) => l.prepMin > 0);
    const base = basket.length > 0 ? basketBaseMin(basket) : this.typicalBase(vendorId);
    const rows = this.kitchenRows(vendorId);
    const slots = schedule(
      this.params(v),
      rows.map((r) => ({ id: r.id, status: r.status, createdAt: r.created_at, acceptedAt: r.accepted_at, preparingAt: r.preparing_at, readyAt: r.ready_at, baseMin: r.base_min })),
      now,
      { id: '__q', baseMin: base },
    );
    const slot = slots.get('__q')!;
    const { p50, p90 } = calibrate((slot.lockerAt - now) / MIN, errStats(recentErrors(db, vendorId)));
    const etaMin = roundMin(p50);
    const wave = nextWave(this.sets.length ? this.sets : stageSets(db), now);
    const flags = getFlags(db);

    const full = isAvailable(v, now) && rows.length >= v.max_active;
    let alternative: Quote['alternative'] = null;
    if (full || (flags.alternatives && etaMin >= 12)) {
      const group = CATEGORY_GROUP[v.category as keyof typeof CATEGORY_GROUP];
      const best = this.vendors
        .filter((o) => o.id !== vendorId && o.available && CATEGORY_GROUP[o.category] === group && (full || o.etaMin <= etaMin * 0.6 - 2))
        .sort((a, b) => a.etaMin - b.etaMin)[0];
      if (best) alternative = { vendorId: best.id, vendorName: best.name, etaMin: best.etaMin };
    }

    return {
      vendorId,
      etaMin,
      etaMaxMin: roundMin(p90),
      reason: this.reason(slot.ahead, v, v.paused_until !== null && v.paused_until > now),
      afterSet:
        wave && wave.inMin >= 0 && wave.inMin <= 30
          ? { etaMin: roundMin(p50 * wave.factor + 2), artist: wave.set.artist, inMin: Math.round(wave.inMin) }
          : null,
      alternative,
      full,
    };
  }

  // Învățarea din realitate (medie mobilă exponențială).
  learnAccept(r: OrderRow, acceptedAt: number): void {
    const observed = (acceptedAt - r.created_at) / MIN;
    const v = vendorRow(this.ctx.db, r.vendor_id);
    if (!v || observed < 0.05 || observed > 15) return;
    this.ctx.db.run('UPDATE vendors SET accept_min = ? WHERE id = ?', r1x(clamp(ewma(v.accept_min, observed), 0.1, 10)), v.id);
  }

  learnReady(r: OrderRow, readyAt: number): void {
    if (r.preparing_at === null || r.base_min < 0.5) return;
    const ratio = (readyAt - r.preparing_at) / MIN / r.base_min;
    const v = vendorRow(this.ctx.db, r.vendor_id);
    // Sub 35% sau peste 3× din timpul declarat = probabil un click dat prea devreme sau uitat; nu învățăm din el.
    if (!v || ratio < 0.35 || ratio > 3) return;
    this.ctx.db.run('UPDATE vendors SET speed = ? WHERE id = ?', r1x(clamp(ewma(v.speed, ratio), 0.4, 3)), v.id);
  }

  learnLocker(r: OrderRow, inLockerAt: number): void {
    const { db } = this.ctx;
    const v = vendorRow(db, r.vendor_id);
    if (!v) return;
    const loadObserved = r.ready_at !== null ? (inLockerAt - r.ready_at) / MIN : -1;
    if (loadObserved >= 0.1 && loadObserved <= 15) {
      db.run('UPDATE vendors SET load_min = ? WHERE id = ?', r1x(clamp(ewma(v.load_min, loadObserved), 0.2, 10)), v.id);
    }
    // Calibrarea învață din eroarea modelului brut; KPI-ul din panou arată eroarea a ce a văzut clientul.
    if (r.eta_raw_first_at !== null) {
      const raw = clamp((inLockerAt - r.eta_raw_first_at) / MIN, -30, 60);
      const shown = r.eta_first_at !== null ? clamp((inLockerAt - r.eta_first_at) / MIN, -30, 60) : raw;
      db.run(
        'INSERT INTO eta_errors (vendor_id, order_id, err_min, shown_err_min, at) VALUES (?, ?, ?, ?, ?)',
        r.vendor_id, r.id, Math.round(raw * 100) / 100, Math.round(shown * 100) / 100, inLockerAt,
      );
    }
  }
}

const r1x = (x: number) => Math.round(x * 1000) / 1000;

export function hhmm(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
