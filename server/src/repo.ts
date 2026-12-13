// Citirea din bază și transformarea rândurilor în obiectele din contract (shared/types.ts).
import type {
  Category,
  Locker,
  LockerState,
  MenuItem,
  Order,
  OrderLine,
  OrderStatus,
  StageSet,
  Vendor,
} from '../../shared/types.ts';
import { KITCHEN_STATUSES } from '../../shared/types.ts';
import type { Db } from './db.ts';
import { PICKUP_WINDOW_MIN } from './engine/rules.ts';

export interface VendorRow {
  id: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  color: string;
  map_x: number;
  map_y: number;
  is_open: number;
  paused_until: number | null;
  stations: number;
  speed: number;
  accept_min: number;
  load_min: number;
  promoted: number;
  promoted_until: number | null;
  fixed_order: number;
  true_speed: number;
  popularity: number;
  max_active: number;
  price_min: number | null;
  price_max: number | null;
}

export interface OrderRow {
  id: string;
  code: string;
  idem_key: string | null;
  vendor_id: string;
  vendor_name: string;
  device_id: string;
  customer_name: string;
  total: number;
  status: OrderStatus;
  base_min: number;
  eta_p50: number | null;
  eta_p90: number | null;
  eta_at: number | null;
  eta_reason: string | null;
  eta_updated_at: number | null;
  eta_first_at: number | null;
  eta_raw_first_at: number | null;
  locker_id: string | null;
  locker_no: number | null;
  loading: number;
  flagged: number;
  flag_reason: string | null;
  notif_10_at: number | null;
  notif_ready_at: number | null;
  notif_delay_at: number | null;
  notif_expiring_at: number | null;
  eta_at_ten: number | null;
  is_sim: number;
  created_at: number;
  accepted_at: number | null;
  preparing_at: number | null;
  ready_at: number | null;
  in_locker_at: number | null;
  picked_up_at: number | null;
  closed_at: number | null;
}

interface LineRow {
  order_id: string;
  item_id: string;
  name: string;
  qty: number;
  price: number;
  prep_min: number;
}

interface ItemRow {
  id: string;
  vendor_id: string;
  section: string;
  name: string;
  description: string;
  price: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  allergens: string;
  prep_min: number;
  available: number;
  popular: number;
}

interface LockerRow {
  id: string;
  zone: string;
  physical: number;
  is_sim: number;
  state: LockerState;
  order_id: string | null;
  last_seen_at: number | null;
  rssi: number | null;
  order_code: string | null;
  vendor_id: string | null;
}

const VENDOR_SQL = `
  SELECT v.*,
    (SELECT MIN(price) FROM menu_items m WHERE m.vendor_id = v.id AND m.prep_min >= 2) AS price_min,
    (SELECT MAX(price) FROM menu_items m WHERE m.vendor_id = v.id AND m.prep_min >= 2) AS price_max
  FROM vendors v`;

const ORDER_SQL = `SELECT o.*, v.name AS vendor_name FROM orders o JOIN vendors v ON v.id = o.vendor_id`;

export function vendorRows(db: Db): VendorRow[] {
  return db.all<VendorRow>(`${VENDOR_SQL} ORDER BY v.fixed_order`);
}

export function vendorRow(db: Db, id: string): VendorRow | undefined {
  return db.get<VendorRow>(`${VENDOR_SQL} WHERE v.id = ?`, id);
}

export function isAvailable(v: VendorRow, now: number): boolean {
  return v.is_open === 1 && !(v.paused_until !== null && v.paused_until > now);
}

/** Comenzile care ocupă un loc la stand. Locul se eliberează când comanda intră în locker, e respinsă sau anulată. */
export function activeCount(db: Db, vendorId: string): number {
  return (
    db.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM orders WHERE vendor_id = ? AND status IN (${KITCHEN_STATUSES.map(() => '?').join(',')})`,
      vendorId, ...KITCHEN_STATUSES,
    )?.n ?? 0
  );
}

export function toVendor(v: VendorRow, now: number): Vendor {
  const promotedActive = v.promoted === 1 && (v.promoted_until === null || v.promoted_until > now);
  return {
    id: v.id,
    name: v.name,
    category: v.category as Category,
    tagline: v.tagline,
    description: v.description,
    color: v.color,
    mapX: v.map_x,
    mapY: v.map_y,
    isOpen: v.is_open === 1,
    pausedUntil: v.paused_until !== null && v.paused_until > now ? v.paused_until : null,
    stations: v.stations,
    maxActive: v.max_active,
    promoted: promotedActive,
    promotedUntil: promotedActive ? v.promoted_until : null,
    priceMin: v.price_min ?? 0,
    priceMax: v.price_max ?? 0,
  };
}

export function menu(db: Db, vendorId: string): MenuItem[] {
  return db
    .all<ItemRow>('SELECT * FROM menu_items WHERE vendor_id = ? ORDER BY sort', vendorId)
    .map(toItem);
}

export function itemsByIds(db: Db, ids: string[]): Map<string, MenuItem> {
  const out = new Map<string, MenuItem>();
  for (const id of new Set(ids)) {
    const row = db.get<ItemRow>('SELECT * FROM menu_items WHERE id = ?', id);
    if (row) out.set(id, toItem(row));
  }
  return out;
}

function toItem(r: ItemRow): MenuItem {
  return {
    id: r.id,
    vendorId: r.vendor_id,
    section: r.section,
    name: r.name,
    description: r.description,
    price: r.price,
    kcal: r.kcal,
    protein: r.protein,
    carbs: r.carbs,
    fat: r.fat,
    allergens: JSON.parse(r.allergens) as string[],
    prepMin: r.prep_min,
    available: r.available === 1,
    popular: r.popular === 1,
  };
}

export function orderRow(db: Db, id: string): OrderRow | undefined {
  return db.get<OrderRow>(`${ORDER_SQL} WHERE o.id = ?`, id);
}

export function orderRows(db: Db, where: string, ...params: (string | number)[]): OrderRow[] {
  return db.all<OrderRow>(`${ORDER_SQL} WHERE ${where}`, ...params);
}

export function linesFor(db: Db, orderIds: string[]): Map<string, OrderLine[]> {
  const out = new Map<string, OrderLine[]>();
  if (orderIds.length === 0) return out;
  const marks = orderIds.map(() => '?').join(',');
  const rows = db.all<LineRow>(`SELECT * FROM order_lines WHERE order_id IN (${marks})`, ...orderIds);
  for (const r of rows) {
    const list = out.get(r.order_id) ?? [];
    list.push({ itemId: r.item_id, name: r.name, qty: r.qty, price: r.price });
    out.set(r.order_id, list);
  }
  return out;
}

export function toOrder(r: OrderRow, lines: OrderLine[]): Order {
  return {
    id: r.id,
    code: r.code,
    vendorId: r.vendor_id,
    vendorName: r.vendor_name,
    deviceId: r.device_id,
    customerName: r.customer_name,
    lines,
    total: r.total,
    status: r.status,
    etaMin: r.eta_p50,
    etaMaxMin: r.eta_p90,
    etaAt: r.eta_at,
    etaReason: r.eta_reason,
    etaUpdatedAt: r.eta_updated_at,
    lockerId: r.locker_id,
    lockerNo: r.locker_no,
    loading: r.loading === 1,
    flagged: r.flagged === 1,
    flagReason: r.flag_reason,
    isSim: r.is_sim === 1,
    createdAt: r.created_at,
    acceptedAt: r.accepted_at,
    preparingAt: r.preparing_at,
    readyAt: r.ready_at,
    inLockerAt: r.in_locker_at,
    pickedUpAt: r.picked_up_at,
    closedAt: r.closed_at,
    expiresAt: r.in_locker_at !== null ? r.in_locker_at + PICKUP_WINDOW_MIN * 60_000 : null,
  };
}

export function orders(db: Db, rows: OrderRow[]): Order[] {
  const lines = linesFor(db, rows.map((r) => r.id));
  return rows.map((r) => toOrder(r, lines.get(r.id) ?? []));
}

export function order(db: Db, id: string): Order | null {
  const r = orderRow(db, id);
  return r ? orders(db, [r])[0] : null;
}

export function lockers(db: Db, now: number, includeSim = false): Locker[] {
  const rows = db.all<LockerRow>(
    `SELECT l.*, o.code AS order_code, o.vendor_id AS vendor_id
     FROM lockers l LEFT JOIN orders o ON o.id = l.order_id
     ${includeSim ? '' : 'WHERE l.is_sim = 0'} ORDER BY l.sort`,
  );
  return rows.map((r) => toLocker(db, r, now));
}

export function locker(db: Db, id: string, now: number): Locker | null {
  const r = db.get<LockerRow>(
    `SELECT l.*, o.code AS order_code, o.vendor_id AS vendor_id
     FROM lockers l LEFT JOIN orders o ON o.id = l.order_id WHERE l.id = ?`,
    id,
  );
  return r ? toLocker(db, r, now) : null;
}

export const LOCKER_ONLINE_MS = 15_000;

function toLocker(db: Db, r: LockerRow, now: number): Locker {
  let lastCommand: Locker['lastCommand'] = null;
  if (r.physical === 1) {
    const c = db.get<{ door: 'front' | 'back'; created_at: number; acked_at: number | null }>(
      'SELECT door, created_at, acked_at FROM locker_commands WHERE locker_id = ? ORDER BY created_at DESC LIMIT 1',
      r.id,
    );
    if (c) lastCommand = { door: c.door, at: c.created_at, acked: c.acked_at !== null };
  }
  return {
    id: r.id,
    zone: r.zone,
    physical: r.physical === 1,
    state: r.state,
    orderId: r.order_id,
    orderCode: r.order_code,
    vendorId: r.vendor_id,
    online: r.physical === 1 ? r.last_seen_at !== null && now - r.last_seen_at < LOCKER_ONLINE_MS : null,
    lastSeenAt: r.last_seen_at,
    rssi: r.rssi,
    lastCommand,
  };
}

export function stageSets(db: Db): StageSet[] {
  return db
    .all<{ id: number; stage: string; artist: string; starts_at: number; ends_at: number; headliner: number }>(
      'SELECT * FROM stage_sets ORDER BY starts_at',
    )
    .map((s) => ({
      id: s.id,
      stage: s.stage,
      artist: s.artist,
      startsAt: s.starts_at,
      endsAt: s.ends_at,
      headliner: s.headliner === 1,
    }));
}

export function recentErrors(db: Db, vendorId: string, limit = 30): number[] {
  return db
    .all<{ err_min: number }>('SELECT err_min FROM eta_errors WHERE vendor_id = ? ORDER BY id DESC LIMIT ?', vendorId, limit)
    .map((r) => r.err_min);
}
