// Standurile-robot și participanții virtuali pentru stres-testul live.
// Roboții lucrează doar comenzile simulate (is_sim); comenzile reale le mută oamenii din panou.
import { randomUUID } from 'node:crypto';
import type { LiveSimStatus } from '../../../shared/types.ts';
import { clock } from '../clock.ts';
import { MIN, arrivalMultiplier } from '../engine/eta.ts';
import { positionWeight } from '../engine/ranking.ts';
import { hash01, mulberry32, pickWeighted } from '../engine/rng.ts';
import type { Action } from '../engine/rules.ts';
import { menu, orderRows, vendorRows, type OrderRow } from '../repo.ts';
import { getFlags, setFlag, type Ctx } from './context.ts';

const NAMES = ['Andrei', 'Ioana', 'Vlad', 'Maria', 'Radu', 'Ana', 'Mihai', 'Elena', 'Tudor', 'Bianca', 'Matei', 'Irina', 'Luca', 'Sara', 'Darius', 'Carla'];

export class Bots {
  private ctx: Ctx;
  private rng = mulberry32(7);
  private carry = 0;
  ratePerMin = 12;
  created = 0;

  constructor(ctx: Ctx) {
    this.ctx = ctx;
  }

  get running(): boolean {
    return getFlags(this.ctx.db).liveSim;
  }

  setLive(running: boolean, ratePerMin?: number): LiveSimStatus {
    if (ratePerMin !== undefined) this.ratePerMin = Math.max(1, Math.min(120, ratePerMin));
    const flags = setFlag(this.ctx.db, 'liveSim', running);
    this.ctx.emit.org('flags', flags);
    return this.status();
  }

  status(): LiveSimStatus {
    const activeSim =
      this.ctx.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM orders WHERE is_sim = 1 AND status IN ('placed','accepted','preparing','ready','in_locker')")?.n ?? 0;
    return { running: this.running, ratePerMin: this.ratePerMin, created: this.created, activeSim };
  }

  private safe(fn: () => void): void {
    try {
      fn();
    } catch {
      // altcineva a mutat comanda între timp
    }
  }

  tick(dtMs: number): void {
    const { db, orders } = this.ctx;
    const now = clock.now();
    const rows = orderRows(db, "o.is_sim = 1 AND o.status IN ('placed','accepted','preparing','ready','in_locker')");
    const vendors = new Map(vendorRows(db).map((v) => [v.id, v]));
    const act = (r: OrderRow, a: Action) => this.safe(() => orders.act(r.id, a));

    for (const r of rows) {
      const h = hash01(r.id);
      const v = vendors.get(r.vendor_id);
      if (!v) continue;
      if (r.status === 'placed' && now >= r.created_at + (0.3 + 0.6 * h) * MIN) act(r, 'accept');
      else if (r.status === 'preparing' && r.preparing_at !== null) {
        const dur = r.base_min * v.true_speed * (0.8 + 0.5 * hash01(`${r.id}:d`));
        if (now >= r.preparing_at + dur * MIN) act(r, 'ready');
      } else if (r.status === 'ready') {
        if (r.loading === 0) this.safe(() => orders.load(r.id));
        else if (r.ready_at !== null && now >= r.ready_at + (0.6 + 0.8 * h) * MIN) act(r, 'loaded');
      } else if (r.status === 'in_locker' && r.in_locker_at !== null && now >= r.in_locker_at + (1 + 5 * h) * MIN) {
        this.safe(() => orders.act(r.id, 'pickup'));
      }
    }

    // Pornesc comenzile acceptate cât au posturi libere (numărăm și comenzile reale).
    const preparing = new Map(
      db.all<{ vendor_id: string; n: number }>("SELECT vendor_id, COUNT(*) AS n FROM orders WHERE status = 'preparing' GROUP BY vendor_id").map((x) => [x.vendor_id, x.n]),
    );
    const accepted = orderRows(db, "o.is_sim = 1 AND o.status = 'accepted' ORDER BY o.accepted_at");
    for (const r of accepted) {
      const v = vendors.get(r.vendor_id);
      const busy = preparing.get(r.vendor_id) ?? 0;
      if (v && busy < v.stations) {
        act(r, 'start');
        preparing.set(r.vendor_id, busy + 1);
      }
    }

    if (this.running) {
      this.carry += (this.ratePerMin / 60) * (dtMs / 1000) * arrivalMultiplier(this.ctx.live.sets, now);
      while (this.carry >= 1) {
        this.carry -= 1;
        this.safe(() => this.createOne());
      }
    }
  }

  private createOne(): void {
    const { db, orders, live } = this.ctx;
    const vendors = live.vendors.filter((v) => v.available);
    if (vendors.length === 0) return;
    const rows = new Map(vendorRows(db).map((v) => [v.id, v]));
    const weights = vendors.map((v) => (rows.get(v.id)?.popularity ?? 1) * positionWeight(v.rank));
    const v = pickWeighted(vendors, weights, this.rng())!;
    const items = menu(db, v.id).filter((i) => i.available);
    const mains = items.filter((i) => i.prepMin >= 2);
    const extras = items.filter((i) => i.prepMin < 2);
    const main = mains[Math.floor(this.rng() * mains.length)] ?? items[0];
    const lines = [{ itemId: main.id, qty: this.rng() > 0.85 ? 2 : 1 }];
    if (extras.length > 0 && this.rng() > 0.5) lines.push({ itemId: extras[Math.floor(this.rng() * extras.length)].id, qty: 1 });
    this.created++;
    orders.create({
      deviceId: `sim-${this.created}`,
      customerName: NAMES[Math.floor(this.rng() * NAMES.length)],
      vendorId: v.id,
      items: lines,
      idempotencyKey: randomUUID(),
      isSim: true,
    });
  }
}
