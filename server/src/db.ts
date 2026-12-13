// Baza de date: SQLite încorporat în Node, un singur fișier, scris doar de server.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  color TEXT NOT NULL,
  map_x REAL NOT NULL,
  map_y REAL NOT NULL,
  is_open INTEGER NOT NULL DEFAULT 1,
  paused_until INTEGER,
  stations INTEGER NOT NULL,
  speed REAL NOT NULL DEFAULT 1,
  accept_min REAL NOT NULL DEFAULT 0.5,
  load_min REAL NOT NULL DEFAULT 1,
  promoted INTEGER NOT NULL DEFAULT 0,
  promoted_until INTEGER,
  fixed_order INTEGER NOT NULL,
  true_speed REAL NOT NULL DEFAULT 1,
  popularity REAL NOT NULL DEFAULT 1,
  max_active INTEGER NOT NULL DEFAULT 10
);
CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  section TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price INTEGER NOT NULL,
  kcal INTEGER NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  allergens TEXT NOT NULL,
  prep_min REAL NOT NULL,
  available INTEGER NOT NULL DEFAULT 1,
  popular INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  idem_key TEXT UNIQUE,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  device_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  total INTEGER NOT NULL,
  status TEXT NOT NULL,
  base_min REAL NOT NULL,
  eta_p50 REAL,
  eta_p90 REAL,
  eta_at INTEGER,
  eta_reason TEXT,
  eta_updated_at INTEGER,
  eta_first_at INTEGER,
  eta_raw_first_at INTEGER,
  locker_id TEXT,
  locker_no INTEGER,
  loading INTEGER NOT NULL DEFAULT 0,
  flagged INTEGER NOT NULL DEFAULT 0,
  flag_reason TEXT,
  notif_10_at INTEGER,
  notif_ready_at INTEGER,
  notif_delay_at INTEGER,
  notif_expiring_at INTEGER,
  eta_at_ten INTEGER,
  is_sim INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  accepted_at INTEGER,
  preparing_at INTEGER,
  ready_at INTEGER,
  in_locker_at INTEGER,
  picked_up_at INTEGER,
  closed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_orders_vendor_status ON orders(vendor_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_device ON orders(device_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE TABLE IF NOT EXISTS order_lines (
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  qty INTEGER NOT NULL,
  price INTEGER NOT NULL,
  prep_min REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lines_order ON order_lines(order_id);
CREATE TABLE IF NOT EXISTS lockers (
  id TEXT PRIMARY KEY,
  zone TEXT NOT NULL,
  physical INTEGER NOT NULL DEFAULT 0,
  is_sim INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'free',
  order_id TEXT,
  last_seen_at INTEGER,
  rssi INTEGER,
  sort INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS locker_commands (
  id TEXT PRIMARY KEY,
  locker_id TEXT NOT NULL,
  door TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  sent_at INTEGER,
  acked_at INTEGER,
  ok INTEGER
);
CREATE INDEX IF NOT EXISTS idx_cmd_locker ON locker_commands(locker_id, acked_at);
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  push_token TEXT,
  lang TEXT NOT NULL DEFAULT 'ro',
  name TEXT,
  last_seen_at INTEGER
);
CREATE TABLE IF NOT EXISTS blocked_devices (
  vendor_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (vendor_id, device_id)
);
CREATE TABLE IF NOT EXISTS stage_sets (
  id INTEGER PRIMARY KEY,
  stage TEXT NOT NULL,
  artist TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  headliner INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS vendor_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  until_at INTEGER
);
CREATE TABLE IF NOT EXISTS eta_errors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL,
  order_id TEXT,
  err_min REAL NOT NULL,
  shown_err_min REAL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_err_vendor ON eta_errors(vendor_id, id);
CREATE TABLE IF NOT EXISTS kv (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);
`;

export type Row = Record<string, unknown>;

export class Db {
  readonly raw: DatabaseSync;
  readonly file: string;
  private cache = new Map<string, StatementSync>();

  constructor(file: string) {
    this.file = file;
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.raw = new DatabaseSync(file);
    this.raw.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 2000;');
    this.raw.exec(SCHEMA);
    this.migrate();
  }

  /** Coloanele adăugate după prima versiune, pentru bazele de date deja create. */
  private migrate(): void {
    const has = (table: string, col: string) => (this.raw.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === col);
    if (!has('orders', 'locker_no')) this.raw.exec('ALTER TABLE orders ADD COLUMN locker_no INTEGER');
    if (!has('vendors', 'max_active')) this.raw.exec('ALTER TABLE vendors ADD COLUMN max_active INTEGER NOT NULL DEFAULT 10');
  }

  private stmt(sql: string): StatementSync {
    let s = this.cache.get(sql);
    if (!s) {
      s = this.raw.prepare(sql);
      this.cache.set(sql, s);
    }
    return s;
  }

  all<T = Row>(sql: string, ...params: SqlParam[]): T[] {
    return this.stmt(sql).all(...(params as never[])) as T[];
  }

  get<T = Row>(sql: string, ...params: SqlParam[]): T | undefined {
    return this.stmt(sql).get(...(params as never[])) as T | undefined;
  }

  run(sql: string, ...params: SqlParam[]): { changes: number } {
    const r = this.stmt(sql).run(...(params as never[]));
    return { changes: Number(r.changes) };
  }

  tx<T>(fn: () => T): T {
    this.raw.exec('BEGIN IMMEDIATE');
    try {
      const out = fn();
      this.raw.exec('COMMIT');
      return out;
    } catch (err) {
      this.raw.exec('ROLLBACK');
      throw err;
    }
  }

  kvGet<T>(key: string, fallback: T): T {
    const row = this.get<{ v: string }>('SELECT v FROM kv WHERE k = ?', key);
    if (!row) return fallback;
    try {
      return JSON.parse(row.v) as T;
    } catch {
      return fallback;
    }
  }

  kvSet(key: string, value: unknown): void {
    this.run('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', key, JSON.stringify(value));
  }

  close(): void {
    this.raw.close();
  }
}

export type SqlParam = string | number | null | Record<string, string | number | null>;
