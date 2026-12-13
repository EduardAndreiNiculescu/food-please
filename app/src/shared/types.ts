// GENERAT din shared/ de scripts/sync-shared.mjs. Nu edita aici: editează shared/ și rulează scriptul.
// Contractul comun dintre server, panou și aplicație.
// Sursa e aici (shared/). `node scripts/sync-shared.mjs` îl copiază în panel/src/shared și app/src/shared.
// Doar sintaxă care se poate șterge (serverul rulează TypeScript direct în Node): fără enum, fără namespace.

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'in_locker'
  | 'picked_up'
  | 'rejected'
  | 'cancelled'
  | 'expired';

export const KITCHEN_STATUSES: readonly OrderStatus[] = ['placed', 'accepted', 'preparing', 'ready'];
export const ACTIVE_STATUSES: readonly OrderStatus[] = [...KITCHEN_STATUSES, 'in_locker'];
export const FINAL_STATUSES: readonly OrderStatus[] = ['picked_up', 'rejected', 'cancelled', 'expired'];

export type Lang = 'ro' | 'en';

export const STATUS_LABELS: Record<OrderStatus, Record<Lang, string>> = {
  placed: { ro: 'Plasată', en: 'Placed' },
  accepted: { ro: 'Acceptată', en: 'Accepted' },
  preparing: { ro: 'În preparare', en: 'Preparing' },
  ready: { ro: 'Se pune în locker', en: 'Going into the locker' },
  in_locker: { ro: 'În locker', en: 'In the locker' },
  picked_up: { ro: 'Ridicată', en: 'Picked up' },
  rejected: { ro: 'Respinsă', en: 'Rejected' },
  cancelled: { ro: 'Anulată', en: 'Cancelled' },
  expired: { ro: 'Expirată', en: 'Expired' },
};

export type Category =
  | 'burgers'
  | 'pizza'
  | 'shawarma'
  | 'langos'
  | 'grill'
  | 'asian'
  | 'vegan'
  | 'dessert';

export const CATEGORY_LABELS: Record<Category, Record<Lang, string>> = {
  burgers: { ro: 'Burgeri', en: 'Burgers' },
  pizza: { ro: 'Pizza', en: 'Pizza' },
  shawarma: { ro: 'Shaorma', en: 'Shawarma' },
  langos: { ro: 'Langoși', en: 'Lángos' },
  grill: { ro: 'Grătar', en: 'Grill' },
  asian: { ro: 'Asiatic', en: 'Asian' },
  vegan: { ro: 'Vegan', en: 'Vegan' },
  dessert: { ro: 'Desert și cafea', en: 'Dessert & coffee' },
};

/** Grupele în care căutăm o alternativă mai rapidă (un desert nu înlocuiește o masă). */
export const CATEGORY_GROUP: Record<Category, 'meal' | 'sweet'> = {
  burgers: 'meal',
  pizza: 'meal',
  shawarma: 'meal',
  langos: 'meal',
  grill: 'meal',
  asian: 'meal',
  vegan: 'meal',
  dessert: 'sweet',
};

export type LoadLevel = 'free' | 'moderate' | 'busy';

/** Sub 8 min = liber, 8–15 = moderat, peste 15 = aglomerat. */
export function loadLevel(etaMin: number): LoadLevel {
  if (etaMin < 8) return 'free';
  if (etaMin <= 15) return 'moderate';
  return 'busy';
}

export interface Vendor {
  id: string;
  name: string;
  category: Category;
  tagline: string;
  description: string;
  /** Culoarea de accent a standului (card, pin pe hartă). */
  color: string;
  /** Poziția pe harta SVG (spațiul 384 x 700 al MapArt). */
  mapX: number;
  mapY: number;
  isOpen: boolean;
  pausedUntil: number | null;
  stations: number;
  /** Câte comenzi digitale active primește standul deodată (nu e capacitatea totală a bucătăriei). */
  maxActive: number;
  promoted: boolean;
  promotedUntil: number | null;
  /** Prețuri în bani. */
  priceMin: number;
  priceMax: number;
}

export interface Surge {
  inMin: number;
  artist: string;
  stage: string;
  factor: number;
}

export interface VendorLive extends Vendor {
  /** 0 = primul în listă. */
  rank: number;
  /** Cât ai aștepta dacă ai comanda acum o comandă tipică (P50, minute). */
  etaMin: number;
  etaMaxMin: number;
  level: LoadLevel;
  /** Comenzi în bucătărie (plasate, acceptate, în preparare, gata). */
  queue: number;
  orders15: number;
  /** Primește comenzi acum: e deschis, nu e în pauză și n-a atins limita. */
  available: boolean;
  /** Deschis, dar a atins limita de comenzi active. */
  full: boolean;
  /** De ce e pe poziția asta (pentru panoul organizatorului). */
  reason: string;
  surge: Surge | null;
  learnedSpeed: number;
}

export interface MenuItem {
  id: string;
  vendorId: string;
  section: string;
  name: string;
  description: string;
  /** Bani. */
  price: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  allergens: string[];
  prepMin: number;
  available: boolean;
  popular: boolean;
}

export interface OrderLine {
  itemId: string;
  name: string;
  qty: number;
  /** Prețul unitar, în bani. */
  price: number;
}

export interface Order {
  id: string;
  code: string;
  vendorId: string;
  vendorName: string;
  deviceId: string;
  customerName: string;
  lines: OrderLine[];
  total: number;
  status: OrderStatus;
  /** Minute rămase până e în locker (P50), la momentul etaUpdatedAt. */
  etaMin: number | null;
  etaMaxMin: number | null;
  /** Momentul (ceasul serverului) la care estimăm că e în locker. */
  etaAt: number | null;
  etaReason: string | null;
  etaUpdatedAt: number | null;
  /** Lockerul din sistem (A1 e cutia fizică). Clientul nu-l vede: vede lockerNo. */
  lockerId: string | null;
  /** Numărul ușii afișat clientului și standului, ales aleatoriu dintre ușile libere. */
  lockerNo: number | null;
  /** Standul pune comanda în locker (între „Pune în locker” și „Am încărcat”). */
  loading: boolean;
  flagged: boolean;
  flagReason: string | null;
  isSim: boolean;
  createdAt: number;
  acceptedAt: number | null;
  preparingAt: number | null;
  readyAt: number | null;
  inLockerAt: number | null;
  pickedUpAt: number | null;
  closedAt: number | null;
  /** Până când poate fi ridicată (60 de minute din momentul în care intră în locker). */
  expiresAt: number | null;
}

export type LockerState = 'free' | 'reserved' | 'loading' | 'occupied' | 'expired';

export interface Locker {
  id: string;
  zone: string;
  physical: boolean;
  state: LockerState;
  orderId: string | null;
  orderCode: string | null;
  vendorId: string | null;
  online: boolean | null;
  lastSeenAt: number | null;
  rssi: number | null;
  lastCommand: { door: 'front' | 'back'; at: number; acked: boolean } | null;
}

export interface Quote {
  vendorId: string;
  etaMin: number;
  etaMaxMin: number;
  reason: string;
  afterSet: { etaMin: number; artist: string; inMin: number } | null;
  alternative: { vendorId: string; vendorName: string; etaMin: number } | null;
  /** Standul a atins limita de comenzi active: coșul nu se poate trimite acum. */
  full: boolean;
}

export type NotifyKind = 'ten' | 'ready' | 'delay' | 'expiring';

export interface NotifyPayload {
  kind: NotifyKind;
  orderId: string;
  title: string;
  body: string;
  at: number;
}

export interface StageSet {
  id: number;
  stage: string;
  artist: string;
  startsAt: number;
  endsAt: number;
  headliner: boolean;
}

export interface Flags {
  dynamicRanking: boolean;
  alternatives: boolean;
  llm: boolean;
  push: boolean;
  liveSim: boolean;
}

export interface HealthPart {
  ok: boolean;
  detail: string;
}

export interface Health {
  now: number;
  uptimeS: number;
  server: HealthPart;
  db: HealthPart;
  sockets: HealthPart & { count: number };
  locker: HealthPart & { lastSeenAgoS: number | null; rssi: number | null };
  push: HealthPart & { configured: boolean };
  llm: HealthPart & { configured: boolean };
  internet: HealthPart;
}

export interface SimRun {
  key: 'baseline' | 'ai' | 'ai_dynamic';
  label: string;
  ai: boolean;
  dynamic: boolean;
  orders: number;
  lost: number;
  meanAbsErr: number;
  p90AbsErr: number;
  tenHitPct: number;
  waitP50: number;
  waitP95: number;
  maxQueue: number;
  imbalance: number;
  perMin: number;
  series: { t: number; maxQueue: number; meanQueue: number }[];
}

export interface SimReport {
  seed: number;
  durationMin: number;
  runs: SimRun[];
  generatedAt: number;
}

export interface LiveSimStatus {
  running: boolean;
  ratePerMin: number;
  created: number;
  activeSim: number;
}

export interface OrgOverview {
  vendors: VendorLive[];
  lockers: Locker[];
  flags: Flags;
  sets: StageSet[];
  stats: {
    activeOrders: number;
    inLocker: number;
    avgWaitMin: number | null;
    etaErrMean: number | null;
    etaErrP90: number | null;
    completedToday: number;
  };
  sim: LiveSimStatus;
  clockOffsetMin: number;
}

/** 4850 -> „48,50 lei”, 4800 -> „48 lei”. */
export function formatLei(bani: number): string {
  const lei = bani / 100;
  const txt = Number.isInteger(lei) ? String(lei) : lei.toFixed(2).replace('.', ',');
  return `${txt} lei`;
}

/** Minutele afișate clientului: „~8 min”, niciodată sub 1. */
export function roundMin(min: number): number {
  return Math.max(1, Math.round(min));
}
