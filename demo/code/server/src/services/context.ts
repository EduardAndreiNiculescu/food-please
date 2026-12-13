// Legătura dintre servicii: fiecare primește contextul, nu se importă unul pe altul în cerc.
import type { Flags, Locker, NotifyPayload, Order, VendorLive } from '../../../shared/types.ts';
import type { Config } from '../config.ts';
import type { Db } from '../db.ts';
import { DEFAULT_FLAGS } from '../seed.ts';
import type { Apns } from './apns.ts';
import type { Bots } from './bots.ts';
import type { Live } from './live.ts';
import type { Llm } from './llm.ts';
import type { Lockers } from './lockers.ts';
import type { Notifier } from './notifier.ts';
import type { Orders } from './orders.ts';

/** Ce trimite serverul în timp real (implementat cu Socket.io în http/realtime.ts). */
export interface Emitter {
  order(o: Order): void;
  vendors(list: VendorLive[]): void;
  locker(l: Locker): void;
  notify(deviceId: string, payload: NotifyPayload): void;
  org(event: string, payload: unknown): void;
  socketCount(): number;
}

export class Presence {
  private devices = new Map<string, { sockets: number; foreground: boolean }>();

  connect(deviceId: string): void {
    const d = this.devices.get(deviceId) ?? { sockets: 0, foreground: true };
    d.sockets++;
    d.foreground = true;
    this.devices.set(deviceId, d);
  }

  disconnect(deviceId: string): void {
    const d = this.devices.get(deviceId);
    if (!d) return;
    d.sockets = Math.max(0, d.sockets - 1);
    if (d.sockets === 0) d.foreground = false;
  }

  setForeground(deviceId: string, foreground: boolean): void {
    const d = this.devices.get(deviceId);
    if (d) d.foreground = foreground;
  }

  /** Aplicația e deschisă pe ecran și conectată. */
  isForeground(deviceId: string): boolean {
    const d = this.devices.get(deviceId);
    return !!d && d.sockets > 0 && d.foreground;
  }
}

export interface Ctx {
  cfg: Config;
  db: Db;
  emit: Emitter;
  presence: Presence;
  live: Live;
  orders: Orders;
  lockers: Lockers;
  notifier: Notifier;
  apns: Apns;
  llm: Llm;
  bots: Bots;
  startedAt: number;
}

export function getFlags(db: Db): Flags {
  return { ...DEFAULT_FLAGS, ...db.kvGet<Partial<Flags>>('flags', {}) };
}

export function setFlag(db: Db, key: keyof Flags, value: boolean): Flags {
  const flags = { ...getFlags(db), [key]: value };
  db.kvSet('flags', flags);
  return flags;
}

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
