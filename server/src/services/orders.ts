// Comenzile: creare (idempotentă), tranziții validate, lockerul, blocări și flag-uri.
import { randomUUID } from 'node:crypto';
import type { Lang, Order } from '../../../shared/types.ts';
import { clock } from '../clock.ts';
import { MIN, basketBaseMin } from '../engine/eta.ts';
import { PICKUP_WINDOW_MIN, TRANSITIONS, canTransition, skipTenAtAccept, type Action } from '../engine/rules.ts';
import { activeCount, isAvailable, itemsByIds, order as loadOrder, orderRow, orderRows, vendorRow, type OrderRow } from '../repo.ts';
import { HttpError, type Ctx } from './context.ts';

export const MAX_ACTIVE_PER_DEVICE = 3;
export const MAX_QTY = 10;

export interface CreateInput {
  deviceId: string;
  customerName: string;
  vendorId: string;
  items: { itemId: string; qty: number }[];
  idempotencyKey: string;
  lang?: Lang;
  isSim?: boolean;
}

function codePrefix(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  const letters = words.length >= 2 ? words[0][0] + words[1][0] : (words[0] ?? 'XX').slice(0, 2);
  return letters
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase();
}

export class Orders {
  private ctx: Ctx;

  constructor(ctx: Ctx) {
    this.ctx = ctx;
  }

  get(id: string): Order {
    const o = loadOrder(this.ctx.db, id);
    if (!o) throw new HttpError(404, 'not_found', 'Comanda nu există.');
    return o;
  }

  create(input: CreateInput): Order {
    const { db, live } = this.ctx;
    const now = clock.now();

    const existing = db.get<{ id: string }>('SELECT id FROM orders WHERE idem_key = ?', input.idempotencyKey);
    if (existing) return this.get(existing.id);

    const v = vendorRow(db, input.vendorId);
    if (!v) throw new HttpError(404, 'vendor_not_found', 'Standul nu există.');
    if (!isAvailable(v, now)) {
      throw new HttpError(409, 'vendor_unavailable', v.paused_until ? 'Standul e în pauză. Încearcă puțin mai târziu.' : 'Standul e închis acum.');
    }
    // Limita e verificată aici, nu în aplicație: două comenzi trimise deodată nu pot lua același ultim loc.
    const busy = activeCount(db, v.id);
    if (busy >= v.max_active) {
      throw new HttpError(409, 'vendor_full', `${v.name} a atins limita de ${v.max_active} comenzi active. Alege alt stand sau încearcă puțin mai târziu.`);
    }
    if (!input.isSim) {
      if (db.get('SELECT 1 FROM blocked_devices WHERE vendor_id = ? AND device_id = ?', v.id, input.deviceId)) {
        throw new HttpError(403, 'blocked', 'Standul nu mai acceptă comenzi de pe acest telefon.');
      }
      const active = db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM orders WHERE device_id = ? AND status IN ('placed','accepted','preparing','ready','in_locker')",
        input.deviceId,
      )?.n ?? 0;
      if (active >= MAX_ACTIVE_PER_DEVICE) {
        throw new HttpError(429, 'too_many', `Ai deja ${active} comenzi active. Ridică una și apoi comanzi din nou.`);
      }
    }

    const items = itemsByIds(db, input.items.map((i) => i.itemId));
    const lines = input.items.map((l) => {
      const item = items.get(l.itemId);
      if (!item || item.vendorId !== v.id) throw new HttpError(400, 'bad_item', 'Un produs din coș nu mai e în meniul standului.');
      if (!item.available) throw new HttpError(409, 'item_unavailable', `„${item.name}” s-a terminat.`);
      const qty = Math.round(l.qty);
      if (qty < 1 || qty > MAX_QTY) throw new HttpError(400, 'bad_qty', 'Cantitate nevalidă.');
      return { item, qty };
    });
    if (lines.length === 0) throw new HttpError(400, 'empty', 'Coșul e gol.');

    const id = randomUUID();
    const count = db.get<{ n: number }>('SELECT COUNT(*) AS n FROM orders WHERE vendor_id = ?', v.id)?.n ?? 0;
    const code = `${codePrefix(v.name)}-${101 + count}`;
    const total = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
    const base = basketBaseMin(lines.map((l) => ({ prepMin: l.item.prepMin, qty: l.qty })));

    db.tx(() => {
      db.run(
        `INSERT INTO orders (id, code, idem_key, vendor_id, device_id, customer_name, total, status, base_min, is_sim, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'placed', ?, ?, ?)`,
        id, code, input.idempotencyKey, v.id, input.deviceId, input.customerName.trim().slice(0, 40) || 'Participant', total, base, input.isSim ? 1 : 0, now,
      );
      for (const l of lines) {
        db.run('INSERT INTO order_lines (order_id, item_id, name, qty, price, prep_min) VALUES (?, ?, ?, ?, ?, ?)', id, l.item.id, l.item.name, l.qty, l.item.price, l.item.prepMin);
      }
      if (!input.isSim) {
        db.run(
          `INSERT INTO devices (id, lang, name, last_seen_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET lang = excluded.lang, name = excluded.name, last_seen_at = excluded.last_seen_at`,
          input.deviceId, input.lang ?? 'ro', input.customerName, now,
        );
      }
    });

    live.recomputeVendor(v.id);
    live.scheduleRerank();
    const o = this.get(id);
    this.ctx.emit.order(o);
    return o;
  }

  /** Rezervă un locker pentru comandă și îi alege numărul de ușă. Întoarce lockerul sau null dacă nu e niciunul liber. */
  private assignLocker(r: OrderRow): string | null {
    if (r.locker_id) return r.locker_id;
    const { db, lockers } = this.ctx;
    const lockerId = lockers.reserve(r.id, r.is_sim === 1);
    if (!lockerId) return null;
    db.run('UPDATE orders SET locker_id = ?, locker_no = ? WHERE id = ?', lockerId, lockers.pickNumber(r.is_sim === 1), r.id);
    return lockerId;
  }

  /** O tranziție de status, validată de mașina de stări. */
  act(id: string, action: Action): Order {
    const { db, live, lockers, notifier } = this.ctx;
    const r = orderRow(db, id);
    if (!r) throw new HttpError(404, 'not_found', 'Comanda nu există.');
    if (!canTransition(action, r.status)) {
      throw new HttpError(409, 'bad_transition', `Comanda e „${r.status}”, nu se poate „${action}”.`);
    }
    const now = clock.now();
    const to = TRANSITIONS[action].to;

    switch (action) {
      case 'accept':
        db.run('UPDATE orders SET status = ?, accepted_at = ? WHERE id = ?', to, now, id);
        live.learnAccept(r, now);
        break;
      case 'start':
        db.run('UPDATE orders SET status = ?, preparing_at = ? WHERE id = ?', to, now, id);
        break;
      case 'ready': {
        db.run('UPDATE orders SET status = ?, ready_at = ? WHERE id = ?', to, now, id);
        live.learnReady(r, now);
        this.assignLocker(r);
        break;
      }
      case 'loaded': {
        const lockerId = this.assignLocker(r);
        if (!lockerId) throw new HttpError(409, 'no_locker', 'Niciun locker liber acum.');
        db.run('UPDATE orders SET status = ?, in_locker_at = ?, loading = 0 WHERE id = ?', to, now, id);
        lockers.setState(lockerId, 'occupied', id);
        live.learnLocker(r, now);
        break;
      }
      case 'pickup':
        db.run('UPDATE orders SET status = ?, picked_up_at = ?, closed_at = ? WHERE id = ?', to, now, now, id);
        if (r.locker_id) lockers.setState(r.locker_id, 'free');
        break;
      case 'expire':
        db.run('UPDATE orders SET status = ? WHERE id = ?', to, id);
        if (r.locker_id) lockers.setState(r.locker_id, 'expired', id);
        break;
      case 'reject':
      case 'cancel':
        db.run('UPDATE orders SET status = ?, closed_at = ?, loading = 0 WHERE id = ?', to, now, id);
        if (r.locker_id) lockers.setState(r.locker_id, 'free');
        break;
    }

    live.recomputeVendor(r.vendor_id);
    if (action === 'accept') {
      const after = orderRow(db, id);
      if (after && skipTenAtAccept(after.eta_at, now)) db.run('UPDATE orders SET notif_10_at = 0 WHERE id = ?', id);
    }
    if (action === 'loaded' && r.is_sim === 0) notifier.deliver(id, 'ready');
    live.scheduleRerank();
    const o = this.get(id);
    this.ctx.emit.order(o);
    return o;
  }

  /** „Pune în locker”: se deschide ușa din spate și standul încarcă. */
  load(id: string): Order {
    const { db, lockers } = this.ctx;
    const r = orderRow(db, id);
    if (!r) throw new HttpError(404, 'not_found', 'Comanda nu există.');
    if (r.status !== 'ready') throw new HttpError(409, 'bad_transition', 'Comanda trebuie să fie „gata” ca s-o pui în locker.');
    const lockerId = this.assignLocker(r);
    if (!lockerId) throw new HttpError(409, 'no_locker', 'Niciun locker liber acum.');
    db.run('UPDATE orders SET loading = 1 WHERE id = ?', id);
    lockers.setState(lockerId, 'loading', id);
    lockers.open(lockerId, 'back', `load ${r.code}`);
    const o = this.get(id);
    this.ctx.emit.order(o);
    return o;
  }

  /** Clientul deschide lockerul din aplicație. */
  customerOpen(id: string, deviceId: string): Order {
    const { db, lockers } = this.ctx;
    const r = orderRow(db, id);
    if (!r) throw new HttpError(404, 'not_found', 'Comanda nu există.');
    if (r.device_id !== deviceId) throw new HttpError(403, 'not_yours', 'Comanda nu e de pe acest telefon.');
    const now = clock.now();
    if (r.status === 'picked_up' && r.locker_id && r.picked_up_at && now - r.picked_up_at < 3 * MIN) {
      const free = db.get("SELECT 1 FROM lockers WHERE id = ? AND state = 'free'", r.locker_id);
      if (!free) throw new HttpError(409, 'locker_reused', 'Lockerul a fost deja folosit pentru altă comandă.');
      lockers.open(r.locker_id, 'front', `reopen ${r.code}`);
      return this.get(id);
    }
    if (r.status !== 'in_locker' || !r.locker_id) throw new HttpError(409, 'not_in_locker', 'Comanda nu e încă în locker.');
    lockers.open(r.locker_id, 'front', `pickup ${r.code}`);
    return this.act(id, 'pickup');
  }

  customerCancel(id: string, deviceId: string): Order {
    const r = orderRow(this.ctx.db, id);
    if (!r) throw new HttpError(404, 'not_found', 'Comanda nu există.');
    if (r.device_id !== deviceId) throw new HttpError(403, 'not_yours', 'Comanda nu e de pe acest telefon.');
    if (r.status !== 'placed') throw new HttpError(409, 'too_late', 'Standul a acceptat deja comanda, nu se mai poate anula.');
    return this.act(id, 'cancel');
  }

  /** Comanda expirată se scoate prin spate, iar lockerul se eliberează. */
  retrieve(id: string): Order {
    const { db, lockers } = this.ctx;
    const r = orderRow(db, id);
    if (!r) throw new HttpError(404, 'not_found', 'Comanda nu există.');
    if (r.status !== 'expired' || !r.locker_id) throw new HttpError(409, 'bad_transition', 'Doar comenzile expirate se scot din locker.');
    lockers.open(r.locker_id, 'back', `retrieve ${r.code}`);
    lockers.setState(r.locker_id, 'free');
    db.run('UPDATE orders SET closed_at = ? WHERE id = ?', clock.now(), id);
    const o = this.get(id);
    this.ctx.emit.order(o);
    return o;
  }

  flag(id: string, flagged: boolean, reason: string | null): Order {
    this.ctx.db.run('UPDATE orders SET flagged = ?, flag_reason = ? WHERE id = ?', flagged ? 1 : 0, flagged ? reason : null, id);
    const o = this.get(id);
    this.ctx.emit.order(o);
    return o;
  }

  block(vendorId: string, deviceId: string, blocked: boolean): void {
    if (blocked) {
      this.ctx.db.run('INSERT OR IGNORE INTO blocked_devices (vendor_id, device_id, created_at) VALUES (?, ?, ?)', vendorId, deviceId, clock.now());
    } else {
      this.ctx.db.run('DELETE FROM blocked_devices WHERE vendor_id = ? AND device_id = ?', vendorId, deviceId);
    }
  }

  isBlocked(vendorId: string, deviceId: string): boolean {
    return !!this.ctx.db.get('SELECT 1 FROM blocked_devices WHERE vendor_id = ? AND device_id = ?', vendorId, deviceId);
  }

  /** Comenzile care au stat 60 de minute în locker. */
  expireDue(): void {
    const now = clock.now();
    for (const r of orderRows(this.ctx.db, "o.status = 'in_locker' AND o.in_locker_at <= ?", now - PICKUP_WINDOW_MIN * MIN)) {
      this.act(r.id, 'expire');
    }
  }
}
