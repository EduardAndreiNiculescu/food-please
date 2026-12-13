// Umple baza cu datele mock și reface starea de demo („Reset demo”).
import { LOCKER_ZONE, SEED_PROMOTED, SEED_SETS, SEED_VENDORS, itemId } from '../../shared/seed.ts';
import type { Db } from './db.ts';
import { MIN, basketBaseMin } from './engine/eta.ts';
import { mulberry32, normal } from './engine/rng.ts';

export const PHYSICAL_LOCKER = 'A1';
export const DEMO_LOCKERS = 12;
export const SIM_LOCKERS = 200;

export const DEFAULT_FLAGS = {
  dynamicRanking: true,
  alternatives: true,
  llm: true,
  push: true,
  liveSim: false,
};

export function isEmpty(db: Db): boolean {
  return (db.get<{ n: number }>('SELECT COUNT(*) AS n FROM vendors')?.n ?? 0) === 0;
}

/** Șterge tot și pune datele mock, cu programul scenelor relativ la `now`. */
export function seed(db: Db, now: number, opts: { demoQueue?: boolean } = {}): void {
  const rng = mulberry32(42);
  db.tx(() => {
    for (const t of ['order_lines', 'orders', 'locker_commands', 'lockers', 'menu_items', 'vendor_events', 'eta_errors', 'blocked_devices', 'stage_sets', 'vendors']) {
      db.run(`DELETE FROM ${t}`);
    }
    db.kvSet('flags', DEFAULT_FLAGS);
    db.kvSet('rankMemo', {});

    SEED_VENDORS.forEach((v, vi) => {
      db.run(
        `INSERT INTO vendors (id, name, category, tagline, description, color, map_x, map_y, stations, fixed_order, promoted, true_speed, popularity)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        v.id, v.name, v.category, v.tagline, v.description, v.color, v.mapX, v.mapY, v.stations, vi,
        v.id === SEED_PROMOTED ? 1 : 0, v.trueSpeed, v.popularity,
      );
      v.items.forEach((it, ii) => {
        db.run(
          `INSERT INTO menu_items (id, vendor_id, section, name, description, price, kcal, protein, carbs, fat, allergens, prep_min, popular, sort)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          itemId(v.id, ii), v.id, it.section, it.name, it.description, it.price, it.kcal, it.protein, it.carbs, it.fat,
          JSON.stringify(it.allergens), it.prepMin, it.popular ? 1 : 0, ii,
        );
      });
      // Istoric: erorile ultimelor comenzi, ca intervalele să fie calibrate din prima.
      for (let k = 0; k < 14; k++) {
        db.run('INSERT INTO eta_errors (vendor_id, err_min, at) VALUES (?, ?, ?)', v.id, Math.round((0.4 + 1.4 * normal(rng)) * 10) / 10, now - (60 - k * 4) * MIN);
      }
    });

    for (let i = 1; i <= DEMO_LOCKERS; i++) {
      db.run('INSERT INTO lockers (id, zone, physical, is_sim, sort) VALUES (?, ?, ?, 0, ?)', `A${i}`, LOCKER_ZONE.name, i === 1 ? 1 : 0, i);
    }
    for (let i = 1; i <= SIM_LOCKERS; i++) {
      db.run('INSERT INTO lockers (id, zone, physical, is_sim, sort) VALUES (?, ?, 0, 1, ?)', `S${i}`, 'Simulare', 1000 + i);
    }

    SEED_SETS.forEach((s, i) => {
      db.run(
        'INSERT INTO stage_sets (id, stage, artist, starts_at, ends_at, headliner) VALUES (?, ?, ?, ?, ?, ?)',
        i + 1, s.stage, s.artist, now + s.startMin * MIN, now + s.endMin * MIN, s.headliner ? 1 : 0,
      );
    });

    if (opts.demoQueue) seedDemoQueue(db, now);
  });
}

/**
 * Numele, descrierile și culorile vin din shared/seed.ts. La pornire le aducem la zi în baza existentă,
 * fără să ștergem comenzile (altfel ar trebui „Reset demo” după fiecare schimbare de nume).
 */
export function syncCatalog(db: Db): void {
  db.tx(() => {
    for (const v of SEED_VENDORS) {
      db.run('UPDATE vendors SET name = ?, category = ?, tagline = ?, description = ?, color = ? WHERE id = ?', v.name, v.category, v.tagline, v.description, v.color, v.id);
      v.items.forEach((it, ii) => {
        db.run('UPDATE menu_items SET section = ?, name = ?, description = ? WHERE id = ?', it.section, it.name, it.description, itemId(v.id, ii));
      });
    }
  });
}

/** Câteva comenzi simulate la Patty Club, ca standul să fie aglomerat în demo (~15 min). */
function seedDemoQueue(db: Db, now: number): void {
  const v = SEED_VENDORS.find((x) => x.id === 'smash-lab')!;
  const plan: { status: string; startedAgoMin: number | null; items: number[] }[] = [
    { status: 'preparing', startedAgoMin: 3, items: [0, 4] },
    { status: 'preparing', startedAgoMin: 1, items: [1] },
    { status: 'preparing', startedAgoMin: 0.5, items: [3, 4] },
    { status: 'accepted', startedAgoMin: null, items: [0, 0] },
    { status: 'accepted', startedAgoMin: null, items: [2, 5] },
    { status: 'placed', startedAgoMin: null, items: [0] },
  ];
  plan.forEach((p, i) => {
    const id = `demo-${i + 1}`;
    const lines = p.items.map((idx) => ({ idx, item: v.items[idx] }));
    const total = lines.reduce((s, l) => s + l.item.price, 0);
    const base = basketBaseMin(lines.map((l) => ({ prepMin: l.item.prepMin, qty: 1 })));
    const created = now - (6 - i) * MIN;
    db.run(
      `INSERT INTO orders (id, code, vendor_id, device_id, customer_name, total, status, base_min, is_sim, created_at, accepted_at, preparing_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      id, `PC-${101 + i}`, v.id, `sim-demo-${i}`, ['Andrei', 'Ioana', 'Vlad', 'Maria', 'Radu', 'Ana'][i], total, p.status, base,
      created, p.status === 'placed' ? null : created + 0.5 * MIN,
      p.startedAgoMin === null ? null : now - p.startedAgoMin * MIN,
    );
    for (const l of lines) {
      db.run('INSERT INTO order_lines (order_id, item_id, name, qty, price, prep_min) VALUES (?, ?, ?, 1, ?, ?)', id, itemId(v.id, l.idx), l.item.name, l.item.price, l.item.prepMin);
    }
  });
}
