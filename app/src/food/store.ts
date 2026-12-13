// Starea FOOD: standurile live, meniurile, coșul, comenzile mele, conexiunea.
// Se salvează pe telefon (AsyncStorage), ca aplicația să pornească instant cu ultimele date.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { ACTIVE_STATUSES, CATEGORY_GROUP, type MenuItem, type Order, type VendorLive } from '../shared/types';
import type { Lang, TabKey } from '../types';
import { uid } from './format';

export const DEFAULT_SERVER = 'http://nibiru-server.local:3000';
const STORAGE_KEY = 'nibiru.food.v1';

export interface CartLine {
  itemId: string;
  qty: number;
}

export interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'error' | 'info';
}

export interface FoodState {
  hydrated: boolean;
  entered: boolean;
  lang: Lang;
  tab: TabKey;
  mapFocus: string | null;
  deviceId: string;
  serverUrl: string;
  connection: 'connecting' | 'online' | 'offline';
  mock: boolean;
  forceMock: boolean;
  serverOffset: number;
  pushEnabled: boolean;
  vendors: VendorLive[];
  vendorsAt: number | null;
  menus: Record<string, MenuItem[]>;
  cart: { vendorId: string | null; lines: CartLine[] };
  orders: Record<string, Order>;
  notified: Record<string, number>;
  toast: Toast | null;
}

interface Actions {
  patch: (p: Partial<FoodState>) => void;
  setTab: (tab: TabKey) => void;
  focusOnMap: (vendorId: string | null) => void;
  setVendors: (list: VendorLive[]) => void;
  setMenu: (vendorId: string, items: MenuItem[]) => void;
  upsertOrder: (o: Order) => void;
  replaceOrders: (list: Order[]) => void;
  addToCart: (vendorId: string, itemId: string, qty: number, replace?: boolean) => 'ok' | 'conflict';
  setQty: (itemId: string, qty: number) => void;
  clearCart: () => void;
  showToast: (text: string, tone?: Toast['tone']) => void;
}

export type Food = FoodState & Actions;

export const useFood = create<Food>()((set, get) => ({
  hydrated: false,
  entered: false,
  lang: 'ro',
  tab: 'home',
  mapFocus: null,
  deviceId: '',
  serverUrl: DEFAULT_SERVER,
  connection: 'connecting',
  mock: false,
  forceMock: false,
  serverOffset: 0,
  pushEnabled: false,
  vendors: [],
  vendorsAt: null,
  menus: {},
  cart: { vendorId: null, lines: [] },
  orders: {},
  notified: {},
  toast: null,

  patch: (p) => set(p),
  setTab: (tab) => set({ tab }),
  focusOnMap: (vendorId) => set({ mapFocus: vendorId, tab: vendorId ? 'map' : get().tab }),
  setVendors: (vendors) => set({ vendors, vendorsAt: Date.now() }),
  setMenu: (vendorId, items) => set((s) => ({ menus: { ...s.menus, [vendorId]: items } })),
  upsertOrder: (o) =>
    set((s) => {
      const prev = s.orders[o.id];
      if (prev && prev.etaUpdatedAt === o.etaUpdatedAt && prev.status === o.status && prev.loading === o.loading && prev.lockerId === o.lockerId) return s;
      return { orders: { ...s.orders, [o.id]: o } };
    }),
  replaceOrders: (list) => set({ orders: Object.fromEntries(list.map((o) => [o.id, o])) }),
  addToCart: (vendorId, itemId, qty, replace = false) => {
    const { cart } = get();
    if (cart.vendorId && cart.vendorId !== vendorId && cart.lines.length > 0 && !replace) return 'conflict';
    const base = cart.vendorId === vendorId ? cart.lines : [];
    const existing = base.find((l) => l.itemId === itemId);
    const lines = existing
      ? base.map((l) => (l.itemId === itemId ? { ...l, qty: Math.min(10, l.qty + qty) } : l))
      : [...base, { itemId, qty }];
    set({ cart: { vendorId, lines } });
    return 'ok';
  },
  setQty: (itemId, qty) =>
    set((s) => {
      const lines = qty <= 0 ? s.cart.lines.filter((l) => l.itemId !== itemId) : s.cart.lines.map((l) => (l.itemId === itemId ? { ...l, qty: Math.min(10, qty) } : l));
      return { cart: { vendorId: lines.length ? s.cart.vendorId : null, lines } };
    }),
  clearCart: () => set({ cart: { vendorId: null, lines: [] } }),
  showToast: (text, tone = 'info') => set({ toast: { id: Date.now(), text, tone } }),
}));

/** Ceasul serverului (contează după „sari +5 min” din demo). */
export const serverNow = () => Date.now() + useFood.getState().serverOffset;

export function cartSummary(s: Pick<FoodState, 'cart' | 'menus'>): { count: number; total: number } {
  const items = s.cart.vendorId ? s.menus[s.cart.vendorId] ?? [] : [];
  let count = 0;
  let total = 0;
  for (const l of s.cart.lines) {
    count += l.qty;
    total += (items.find((i) => i.id === l.itemId)?.price ?? 0) * l.qty;
  }
  return { count, total };
}

/** Cel mai rapid stand disponibil care poate înlocui masa asta (un desert nu înlocuiește o masă). */
export function alternativeFor(v: VendorLive, vendors: VendorLive[]): VendorLive | null {
  const group = CATEGORY_GROUP[v.category];
  return vendors.filter((o) => o.id !== v.id && o.available && CATEGORY_GROUP[o.category] === group).sort((a, b) => a.etaMin - b.etaMin)[0] ?? null;
}

export function activeOrders(orders: Record<string, Order>): Order[] {
  return Object.values(orders)
    .filter((o) => ACTIVE_STATUSES.includes(o.status))
    .sort((a, b) => b.createdAt - a.createdAt);
}

// ——— Salvarea pe telefon ———
type Persisted = Pick<FoodState, 'entered' | 'lang' | 'deviceId' | 'serverUrl' | 'vendors' | 'menus' | 'cart' | 'orders' | 'notified' | 'forceMock'>;

export async function hydrate(): Promise<void> {
  let saved: Partial<Persisted> = {};
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw) as Partial<Persisted>;
  } catch {
    saved = {};
  }
  const orders = Object.fromEntries(
    Object.values(saved.orders ?? {})
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 25)
      .map((o) => [o.id, o]),
  );
  useFood.setState({
    ...saved,
    orders,
    deviceId: saved.deviceId || `ios-${uid()}`,
    serverUrl: saved.serverUrl || DEFAULT_SERVER,
    hydrated: true,
  });
  let timer: ReturnType<typeof setTimeout> | null = null;
  useFood.subscribe((s) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const data: Persisted = {
        entered: s.entered,
        lang: s.lang,
        deviceId: s.deviceId,
        serverUrl: s.serverUrl,
        vendors: s.vendors,
        menus: s.menus,
        cart: s.cart,
        orders: s.orders,
        notified: s.notified,
        forceMock: s.forceMock,
      };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
    }, 400);
  });
}

export async function wipeLocal(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  useFood.setState({ orders: {}, notified: {}, cart: { vendorId: null, lines: [] }, menus: {}, vendors: [], deviceId: `ios-${uid()}` });
}
