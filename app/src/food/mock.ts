// Modul demo offline: dacă serverul nu răspunde, aplicația merge cu datele locale
// și o comandă care trece singură prin statusuri. Așa flow-ul se vede oricum.
import { SEED_PROMOTED, SEED_VENDORS, itemId } from '../shared/seed';
import { loadLevel, type MenuItem, type Order, type VendorLive } from '../shared/types';
import { uid } from './format';
import { deliver } from './notifications';
import { useFood } from './store';
import { STRINGS } from './strings';

const MOCK_ETA: Record<string, number> = {
  'smash-lab': 17,
  'forno-450': 9,
  'shaorma-noptii': 6,
  langoseria: 5,
  'mici-fum': 12,
  'wok-stage': 8,
  'verde-bowl': 4,
  'dulce-drop': 6,
};

export function mockVendors(): VendorLive[] {
  const list = SEED_VENDORS.map((v, i) => {
    const mains = v.items.filter((it) => it.prepMin >= 2).map((it) => it.price);
    const eta = MOCK_ETA[v.id] ?? 8;
    return {
      id: v.id,
      name: v.name,
      category: v.category,
      tagline: v.tagline,
      description: v.description,
      color: v.color,
      mapX: v.mapX,
      mapY: v.mapY,
      isOpen: true,
      pausedUntil: null,
      stations: v.stations,
      maxActive: 10,
      promoted: v.id === SEED_PROMOTED,
      promotedUntil: null,
      priceMin: Math.min(...mains),
      priceMax: Math.max(...mains),
      rank: i,
      etaMin: eta,
      etaMaxMin: Math.round(eta * 1.3 + 1),
      level: loadLevel(eta),
      queue: Math.round(eta / 3),
      orders15: Math.round(eta / 2),
      available: true,
      full: false,
      reason: 'offline',
      surge: null,
      learnedSpeed: 1,
    } satisfies VendorLive;
  });
  const promoted = list.filter((v) => v.promoted);
  const rest = list.filter((v) => !v.promoted).sort((a, b) => Math.floor(a.etaMin / 3) - Math.floor(b.etaMin / 3));
  return [...promoted, ...rest].map((v, rank) => ({ ...v, rank }));
}

export function mockMenu(vendorId: string): MenuItem[] {
  const v = SEED_VENDORS.find((x) => x.id === vendorId);
  if (!v) return [];
  return v.items.map((it, i) => ({
    id: itemId(v.id, i),
    vendorId: v.id,
    section: it.section,
    name: it.name,
    description: it.description,
    price: it.price,
    kcal: it.kcal,
    protein: it.protein,
    carbs: it.carbs,
    fat: it.fat,
    allergens: it.allergens,
    prepMin: it.prepMin,
    available: true,
    popular: !!it.popular,
  }));
}

export function enterMockMode(): void {
  const s = useFood.getState();
  const menus = { ...s.menus };
  for (const v of SEED_VENDORS) if (!menus[v.id]?.length) menus[v.id] = mockMenu(v.id);
  useFood.setState({ mock: true, vendors: s.vendors.length ? s.vendors : mockVendors(), menus });
}

/** O comandă locală care trece prin toate etapele în ~40 de secunde. */
export function createMockOrder(vendorId: string, lines: { itemId: string; qty: number }[]): Order {
  const s = useFood.getState();
  const v = s.vendors.find((x) => x.id === vendorId) ?? mockVendors().find((x) => x.id === vendorId)!;
  const menu = s.menus[vendorId] ?? mockMenu(vendorId);
  const now = Date.now();
  const order: Order = {
    id: `mock-${uid()}`,
    code: `${v.name.slice(0, 2).toUpperCase()}-${100 + Math.floor(Math.random() * 900)}`,
    vendorId,
    vendorName: v.name,
    deviceId: s.deviceId,
    customerName: 'Participant',
    lines: lines.map((l) => {
      const it = menu.find((m) => m.id === l.itemId);
      return { itemId: l.itemId, name: it?.name ?? '?', qty: l.qty, price: it?.price ?? 0 };
    }),
    total: lines.reduce((sum, l) => sum + (menu.find((m) => m.id === l.itemId)?.price ?? 0) * l.qty, 0),
    status: 'placed',
    etaMin: 1,
    etaMaxMin: 2,
    etaAt: now + 40_000,
    etaReason: 'offline',
    etaUpdatedAt: now,
    lockerId: null,
    lockerNo: null,
    loading: false,
    flagged: false,
    flagReason: null,
    isSim: false,
    createdAt: now,
    acceptedAt: null,
    preparingAt: null,
    readyAt: null,
    inLockerAt: null,
    pickedUpAt: null,
    closedAt: null,
    expiresAt: null,
  };
  useFood.getState().upsertOrder(order);
  const door = 1 + Math.floor(Math.random() * 48);
  const step = (ms: number, patch: Partial<Order>, notify?: 'ten' | 'ready') =>
    setTimeout(() => {
      const cur = useFood.getState().orders[order.id];
      if (!cur || cur.status === 'cancelled') return;
      const next = { ...cur, ...patch, etaUpdatedAt: Date.now() };
      useFood.getState().upsertOrder(next);
      const t = STRINGS[useFood.getState().lang];
      if (notify === 'ten') deliver('ten', order.id, `${v.name} · ${t.readyIn} ~10 ${t.min}`, t.notifyWhy);
      if (notify === 'ready') deliver('ready', order.id, t.lockerTitle(String(door)), `${v.name} · ${t.lockerHold}`);
    }, ms);
  step(8_000, { status: 'accepted', acceptedAt: Date.now() + 8_000 });
  step(11_000, { status: 'preparing', preparingAt: Date.now() + 11_000 }, 'ten');
  step(26_000, { status: 'ready', readyAt: Date.now() + 26_000, lockerId: 'A1', lockerNo: door });
  step(32_000, { status: 'in_locker', inLockerAt: Date.now() + 32_000, expiresAt: Date.now() + 32_000 + 3_600_000, etaAt: null }, 'ready');
  return order;
}

/** Anularea offline: merge doar cât standul n-a acceptat comanda, ca pe server. */
export function cancelMockOrder(orderId: string): Order | null {
  const cur = useFood.getState().orders[orderId];
  if (!cur || cur.status !== 'placed') return null;
  const next: Order = { ...cur, status: 'cancelled', closedAt: Date.now(), etaAt: null, etaUpdatedAt: Date.now() };
  useFood.getState().upsertOrder(next);
  return next;
}

export function openMockOrder(orderId: string): Order | null {
  const cur = useFood.getState().orders[orderId];
  if (!cur) return null;
  const next: Order = { ...cur, status: 'picked_up', pickedUpAt: Date.now(), closedAt: Date.now(), etaUpdatedAt: Date.now() };
  useFood.getState().upsertOrder(next);
  return next;
}
