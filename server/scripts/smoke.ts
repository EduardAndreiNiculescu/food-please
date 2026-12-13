// Drumul complet al unei comenzi prin API, în câteva secunde. Rulează-l înainte de fiecare repetiție:
//   npm run smoke                 (server local)
//   npm run smoke -- http://nibiru-server.local:3000
import type { Order, VendorLive } from '../../shared/types.ts';

const base = (process.argv[2] ?? process.env.NIBIRU_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const device = `smoke-${Date.now()}`;
const t0 = performance.now();

async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  const data = (await res.json()) as T & { message?: string };
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${data.message ?? ''}`);
  return data;
}

function step(label: string) {
  console.log(`  ✓ ${label.padEnd(44)} ${Math.round(performance.now() - t0)} ms`);
}

try {
  const health = await api<{ db: { ok: boolean } }>('GET', '/health');
  if (!health.db.ok) throw new Error('baza nu răspunde');
  step('serverul și baza răspund');
  const { vendors } = await api<{ vendors: VendorLive[] }>('GET', '/vendors');
  const v = vendors.find((x) => x.available && x.id !== 'smash-lab') ?? vendors.find((x) => x.available);
  if (!v) throw new Error('niciun stand deschis');
  step(`${vendors.length} standuri, primul: ${vendors[0].name}`);
  const menu = await api<{ id: string; prepMin: number }[]>('GET', `/vendors/${v.id}/menu`);
  let o = await api<Order>('POST', '/orders', {
    deviceId: device,
    customerName: 'Smoke test',
    vendorId: v.id,
    items: [{ itemId: menu.find((i) => i.prepMin >= 2)!.id, qty: 1 }],
    idempotencyKey: `${device}-1`,
    payment: { method: 'card', last4: '4242' },
  });
  step(`comanda ${o.code} la ${v.name}: ~${o.etaMin} min`);
  for (const action of ['accept', 'start', 'ready']) {
    o = await api<Order>('POST', `/orders/${o.id}/action`, { action });
  }
  step('acceptată → în preparare → gata');
  o = await api<Order>('POST', `/orders/${o.id}/load`);
  step(`ușa din spate a lockerului ${o.lockerId} deschisă`);
  o = await api<Order>('POST', `/orders/${o.id}/action`, { action: 'loaded' });
  step('în locker (notificarea „E în locker” a plecat)');
  o = await api<Order>('POST', `/orders/${o.id}/open`, { deviceId: device });
  if (o.status !== 'picked_up') throw new Error(`status final ${o.status}`);
  step('ușa din față deschisă, comanda ridicată');
  console.log(`\n  Totul merge (${Math.round(performance.now() - t0)} ms).\n`);
} catch (err) {
  console.error(`\n  ✗ ${(err as Error).message}\n`);
  process.exit(1);
}
