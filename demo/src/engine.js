// Demo Mode: serverul Food Please (aceleași reguli, aceeași bază SQLite) rulat în pagina vizitatorului.
import { ready, DatabaseSync } from 'node:sqlite';
import { clock } from '../code/server/src/clock.ts';
import { Db } from '../code/server/src/db.ts';
import { apiRouter } from '../code/server/src/http/routes.ts';
import { isEmpty, seed } from '../code/server/src/seed.ts';
import { Bots } from '../code/server/src/services/bots.ts';
import { Presence } from '../code/server/src/services/context.ts';
import { Live } from '../code/server/src/services/live.ts';
import { Llm } from '../code/server/src/services/llm.ts';
import { Lockers } from '../code/server/src/services/lockers.ts';
import { Notifier } from '../code/server/src/services/notifier.ts';
import { Orders } from '../code/server/src/services/orders.ts';
import { SEED_VENDORS, itemId } from '../code/shared/seed.ts';
const KEY = 'fp.demo.db';
const load = () => { try { const s = sessionStorage.getItem(KEY); return s ? Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) : null; } catch { return null; } };
async function start() {
  await ready(load());
  let db;
  try { db = new Db(':memory:'); db.get('SELECT COUNT(*) FROM orders'); } catch { await ready(null); db = new Db(':memory:'); }
  const clients = new Set(), listeners = new Set();
  const send = (rooms, e, d) => { for (const c of clients) if (rooms.some((r) => c.rooms.has(r))) setTimeout(() => c.fire(e, structuredClone(d))); listeners.forEach((f) => f(e, d)); };
  const ctx = { cfg: {}, db, presence: new Presence(), startedAt: Date.now() };
  const emit = {
    order: (o) => send([`vendor:${o.vendorId}`, 'org', ...(o.isSim ? [] : [`device:${o.deviceId}`])], 'order', o),
    vendors: (l) => send(['public'], 'vendors', l),
    locker: (l) => send(['org', ...(l.vendorId ? [`vendor:${l.vendorId}`] : [])], 'locker', l),
    notify: (id, p) => send([`device:${id}`], 'notify', p),
    org: (e, p) => send(['org'], e, p), broadcast: (e, p) => send(['public'], e, p), socketCount: () => clients.size,
  };
  ctx.emit = emit;
  ctx.apns = { configured: false, lastOkAt: null, lastError: null };
  ctx.llm = new Llm({ anthropicKey: '', openaiKey: '', openaiModel: '', timeoutMs: 1 });
  ctx.live = new Live(ctx); ctx.orders = new Orders(ctx); ctx.lockers = new Lockers(ctx); ctx.notifier = new Notifier(ctx); ctx.bots = new Bots(ctx);
  // Lockerul fizic nu e legat la demo-ul public: toate ușile sunt virtuale.
  const virtual = () => db.run('UPDATE lockers SET physical = 0');
  if (isEmpty(db)) seed(db, clock.now(), { demoQueue: true });
  virtual();
  const router = apiRouter(ctx, emit);
  let dirty = null;
  const save = () => { dirty = null; try { const b = db.raw.export(); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); sessionStorage.setItem(KEY, btoa(s)); } catch (e) { console.warn('save', e.message); } };
  const touch = () => { dirty ??= setTimeout(save, 400); };
  addEventListener('pagehide', () => dirty && save());
  ctx.live.recomputeAll();
  setInterval(() => { try { ctx.bots.tick(1000); } catch {} }, 1000);
  setInterval(() => ctx.notifier.tick(), 5000);
  setInterval(() => { for (const v of ctx.live.vendors) ctx.live.recomputeVendor(v.id); ctx.live.rerank(); }, 15000);
  const engine = {
    clients, listeners, now: () => clock.now(),
    async request(method, url, body) {
      try { const r = await router.handle(method, url, body); if (url === '/demo/reset') virtual(); if (method === 'POST') touch(); return structuredClone(r); }
      catch (e) {
        if (e.status) return { status: e.status, body: { error: e.code, message: e.message } };
        if (e.issues) return { status: 400, body: { error: 'bad_request', message: 'Date nevalide.' } };
        console.error(e); return { status: 500, body: { error: 'server', message: 'Mai încearcă o dată.' } };
      }
    },
    vendor: (id) => ctx.live.vendors.find((v) => v.id === id),
    /** Scenariu demo: comenzi simulate, trecute prin aceeași creare de comandă ca una reală. */
    fill(id, n) {
      const v = SEED_VENDORS.find((x) => x.id === id), names = ['Elena', 'Mihai', 'Sorina', 'Paul', 'Dana', 'Luca'];
      for (let i = 0; i < n; i++) { try { ctx.orders.create({ deviceId: `sim-${crypto.randomUUID()}`, customerName: names[i % 6], vendorId: id, items: [{ itemId: itemId(id, i % v.items.length), qty: 1 }], idempotencyKey: crypto.randomUUID(), isSim: true }); } catch { break; } }
      ctx.live.recomputeVendor(id); ctx.live.rerank(true); touch();
    },
  };
  return engine;
}
window.__ready = start().then((e) => (window.__engine = e));
void DatabaseSync;
