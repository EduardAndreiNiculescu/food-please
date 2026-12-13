// Test de încărcare pe un server separat, cu baza în memorie (nu atinge datele de demo).
//   npm run load                  (implicit 3000 de comenzi, 60 în paralel)
//   npm run load -- 5000 100
import { createNibiruServer } from '../src/app.ts';
import { config } from '../src/config.ts';
import { quantile } from '../src/engine/eta.ts';
import { SEED_VENDORS, itemId } from '../../shared/seed.ts';

const total = Number(process.argv[2] ?? 3000);
const concurrency = Number(process.argv[3] ?? 60);
const server = createNibiruServer({ ...config, dbPath: ':memory:', quiet: true, panelDist: '/nu-exista' });
const port = await server.listen(0, '127.0.0.1');
// Testul măsoară viteza, nu limita de comenzi active.
server.ctx.db.run('UPDATE vendors SET max_active = 1000000');
const url = `http://127.0.0.1:${port}/api/orders`;

const latencies: number[] = [];
let errors = 0;
let duplicates = 0;
const ids = new Map<string, string>();
let next = 0;

async function worker() {
  while (next < total) {
    const n = next++;
    const v = SEED_VENDORS[n % SEED_VENDORS.length];
    const retry = n % 10 === 9;
    const key = retry ? `load-key-${n - 1}` : `load-key-${n}`;
    const body = {
      deviceId: `load-dev-${retry ? n - 1 : n}`,
      customerName: 'Load',
      vendorId: retry ? SEED_VENDORS[(n - 1) % SEED_VENDORS.length].id : v.id,
      items: [{ itemId: itemId(retry ? SEED_VENDORS[(n - 1) % SEED_VENDORS.length].id : v.id, 0), qty: 1 }],
      idempotencyKey: key,
      payment: { method: 'card' },
    };
    const t = performance.now();
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const data = (await res.json()) as { id?: string };
      latencies.push(performance.now() - t);
      if (!res.ok || !data.id) errors++;
      else if (ids.has(key) && ids.get(key) !== data.id) duplicates++;
      else ids.set(key, data.id);
    } catch {
      errors++;
    }
  }
}

const t0 = performance.now();
await Promise.all(Array.from({ length: concurrency }, worker));
const secs = (performance.now() - t0) / 1000;
latencies.sort((a, b) => a - b);
const orders = server.ctx.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM orders WHERE is_sim = 0')?.n ?? 0;
console.log(`\n  ${total} cereri în ${secs.toFixed(1)} s → ${Math.round(total / secs)} cereri/s (${concurrency} în paralel)`);
console.log(`  latență p50 ${quantile(latencies, 0.5).toFixed(1)} ms · p95 ${quantile(latencies, 0.95).toFixed(1)} ms · p99 ${quantile(latencies, 0.99).toFixed(1)} ms`);
console.log(`  erori ${errors} · comenzi dublate ${duplicates} · comenzi în bază ${orders} (din ${ids.size} chei unice)\n`);
await server.close();
process.exit(errors > 0 || duplicates > 0 ? 1 : 0);
