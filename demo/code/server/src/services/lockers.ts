// Lockerele: rezervare, comenzile pentru uși (ESP32) și semnalele de la cutia fizică.
import { randomUUID } from 'node:crypto';
import { clock } from '../clock.ts';
import { locker as loadLocker, lockers as loadLockers } from '../repo.ts';
import { PHYSICAL_LOCKER } from '../seed.ts';
import type { Ctx } from './context.ts';

export type Door = 'front' | 'back';

export const COMMAND_TTL_MS = 10_000;
/** Ușile din peretele de lockere: comenzile reale primesc 1–48, cele simulate 49–240. */
export const CLIENT_DOORS = [1, 48] as const;
export const SIM_DOORS = [49, 240] as const;
export const PULSE_MS = 800;

export interface DoorCommand {
  id: string;
  door: Door;
  pulseMs: number;
  ageMs: number;
}

export class Lockers {
  private ctx: Ctx;

  constructor(ctx: Ctx) {
    this.ctx = ctx;
  }

  private emit(id: string): void {
    const l = loadLocker(this.ctx.db, id, clock.now());
    if (l && !id.startsWith('S')) this.ctx.emit.locker(l);
  }

  /** Comenzile reale merg întâi în A1 (cutia fizică), cele simulate în lockerele virtuale S*. */
  reserve(orderId: string, isSim: boolean): string | null {
    const { db } = this.ctx;
    const row = isSim
      ? db.get<{ id: string }>("SELECT id FROM lockers WHERE is_sim = 1 AND state = 'free' ORDER BY sort LIMIT 1")
      : db.get<{ id: string }>("SELECT id FROM lockers WHERE is_sim = 0 AND state = 'free' ORDER BY physical DESC, sort LIMIT 1");
    if (!row) return null;
    db.run("UPDATE lockers SET state = 'reserved', order_id = ? WHERE id = ?", orderId, row.id);
    this.emit(row.id);
    return row.id;
  }

  /** Numărul de ușă văzut de client: aleatoriu, dar unic printre comenzile care încă țin un locker. */
  pickNumber(isSim: boolean): number {
    const [lo, hi] = isSim ? SIM_DOORS : CLIENT_DOORS;
    const used = new Set(
      this.ctx.db.all<{ n: number }>('SELECT locker_no AS n FROM orders WHERE locker_no IS NOT NULL AND closed_at IS NULL').map((r) => r.n),
    );
    const free: number[] = [];
    for (let n = lo; n <= hi; n++) if (!used.has(n)) free.push(n);
    if (free.length === 0) return lo + Math.floor(Math.random() * (hi - lo + 1));
    return free[Math.floor(Math.random() * free.length)];
  }

  setState(id: string, state: 'free' | 'reserved' | 'loading' | 'occupied' | 'expired', orderId?: string | null): void {
    if (state === 'free') this.ctx.db.run("UPDATE lockers SET state = 'free', order_id = NULL WHERE id = ?", id);
    else if (orderId !== undefined) this.ctx.db.run('UPDATE lockers SET state = ?, order_id = ? WHERE id = ?', state, orderId, id);
    else this.ctx.db.run('UPDATE lockers SET state = ? WHERE id = ?', state, id);
    this.emit(id);
  }

  isPhysical(id: string): boolean {
    return !!this.ctx.db.get('SELECT 1 FROM lockers WHERE id = ? AND physical = 1', id);
  }

  /** Deschide o ușă. Lockerele virtuale „se deschid” pe loc; cel fizic primește comanda la următorul polling. */
  open(id: string, door: Door, reason: string): void {
    if (!this.isPhysical(id)) return;
    const now = clock.now();
    this.ctx.db.run(
      'INSERT INTO locker_commands (id, locker_id, door, reason, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
      randomUUID().slice(0, 8), id, door, reason, now, now + COMMAND_TTL_MS,
    );
    this.emit(id);
  }

  /** ESP32 întreabă: are ceva de deschis? Fiecare întrebare contează și ca semn de viață. */
  nextCommand(id: string): DoorCommand | null {
    const { db } = this.ctx;
    const now = clock.now();
    const wasOnline = this.wasOnline(id, now);
    db.run('UPDATE lockers SET last_seen_at = ? WHERE id = ?', now, id);
    if (!wasOnline) this.emit(id);
    const c = db.get<{ id: string; door: Door; created_at: number }>(
      'SELECT id, door, created_at FROM locker_commands WHERE locker_id = ? AND acked_at IS NULL AND expires_at > ? ORDER BY created_at LIMIT 1',
      id, now,
    );
    if (!c) return null;
    db.run('UPDATE locker_commands SET sent_at = ? WHERE id = ?', now, c.id);
    return { id: c.id, door: c.door, pulseMs: PULSE_MS, ageMs: now - c.created_at };
  }

  ack(id: string, commandId: string, ok: boolean): void {
    this.ctx.db.run('UPDATE locker_commands SET acked_at = ?, ok = ? WHERE id = ? AND locker_id = ?', clock.now(), ok ? 1 : 0, commandId, id);
    this.emit(id);
  }

  heartbeat(id: string, rssi: number | null): void {
    const now = clock.now();
    const wasOnline = this.wasOnline(id, now);
    this.ctx.db.run('UPDATE lockers SET last_seen_at = ?, rssi = COALESCE(?, rssi) WHERE id = ?', now, rssi, id);
    if (!wasOnline) this.emit(id);
  }

  private wasOnline(id: string, now: number): boolean {
    const r = this.ctx.db.get<{ last_seen_at: number | null }>('SELECT last_seen_at FROM lockers WHERE id = ?', id);
    return !!r?.last_seen_at && now - r.last_seen_at < 15_000;
  }

  /** Senzorul ușii: ușa din spate închisă după încărcare = comanda e în locker. */
  doorEvent(id: string, door: Door, state: 'open' | 'closed'): void {
    if (door !== 'back' || state !== 'closed') return;
    const r = this.ctx.db.get<{ order_id: string | null; state: string }>('SELECT order_id, state FROM lockers WHERE id = ?', id);
    if (r?.order_id && r.state === 'loading') this.ctx.orders.act(r.order_id, 'loaded');
  }

  list(includeSim = false) {
    return loadLockers(this.ctx.db, clock.now(), includeSim);
  }

  physicalId(): string {
    return PHYSICAL_LOCKER;
  }
}
