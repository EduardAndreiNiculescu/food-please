// Simulatorul pentru stres-test: o seară întreagă de festival rulată în memorie, în sub o secundă.
// Aceleași sosiri (același seed) pentru toate variantele, ca diferențele să vină doar din AI și din listă.
import { SEED_PROMOTED, SEED_VENDORS, type SeedVendor } from '../../../shared/seed.ts';
import { CATEGORY_GROUP, type SimReport, type SimRun, type StageSet } from '../../../shared/types.ts';
import {
  MIN,
  arrivalMultiplier,
  basketBaseMin,
  calibrate,
  errStats,
  ewma,
  quantile,
  schedule,
  type EtaOrder,
} from './eta.ts';
import { positionWeight, rankVendors, type BandMemo } from './ranking.ts';
import { lognormal, mulberry32, pickWeighted, poisson } from './rng.ts';

const DT = 0.25 * MIN;
const DECLARED = { accept: 0.5, load: 1.0 };

export interface SimOptions {
  seed?: number;
  durationMin?: number;
  baseRatePerMin?: number;
}

interface Arrival {
  t: number;
  uVendor: number;
  uMain: number;
  uExtra: number;
  uAlt: number;
  uBalk: number;
  noise: number;
  uAccept: number;
  uLoad: number;
}

interface SimOrder extends EtaOrder {
  vendor: number;
  /** Ce vede clientul (P50 calibrat). */
  predictedAt: number;
  /** Estimarea brută a cozii; erorile față de ea calibrează modelul. */
  rawPredictedAt: number;
  trueDurMin: number;
  trueAcceptMin: number;
  trueLoadMin: number;
  lockerAt: number | null;
  tenAt: number | null;
  tenSkip: boolean;
  tenFixedAt: number;
}

interface SimVendor {
  seed: SeedVendor;
  index: number;
  speed: number;
  accept: number;
  load: number;
  errors: number[];
  orders: SimOrder[];
  meanBase: number;
}

function simSets(): StageSet[] {
  const set = (id: number, stage: string, artist: string, start: number, end: number, headliner: boolean): StageSet => ({
    id,
    stage,
    artist,
    startsAt: start * MIN,
    endsAt: end * MIN,
    headliner,
  });
  return [
    set(1, 'Scena Mare', 'Nova Drift', -20, 60, true),
    set(2, 'Scena Mare', 'Kosmo', 80, 150, true),
    set(3, 'Scena Mare', 'Aurora Lane', 165, 225, true),
    set(4, 'Scena Pădure', 'Delta Bloom', 0, 35, false),
    set(5, 'Scena Pădure', 'Lumen', 50, 100, false),
    set(6, 'Scena Pădure', 'Mira Vale', 130, 185, false),
  ];
}

function makeArrivals(seed: number, durationMin: number, baseRate: number, sets: StageSet[]): Arrival[] {
  const rng = mulberry32(seed);
  const out: Arrival[] = [];
  for (let t = 0; t < durationMin * MIN; t += DT) {
    const lambda = baseRate * arrivalMultiplier(sets, t) * (DT / MIN);
    const n = poisson(rng, lambda);
    for (let k = 0; k < n; k++) {
      out.push({
        t: t + rng() * DT,
        uVendor: rng(),
        uMain: rng(),
        uExtra: rng(),
        uAlt: rng(),
        uBalk: rng(),
        noise: lognormal(rng, 0.25),
        uAccept: rng(),
        uLoad: rng(),
      });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

function basketFor(v: SeedVendor, uMain: number, uExtra: number): { prepMin: number; qty: number }[] {
  const mains = v.items.filter((i) => i.prepMin >= 2);
  const extras = v.items.filter((i) => i.prepMin < 2);
  const main = mains[Math.min(mains.length - 1, Math.floor(uMain * mains.length))] ?? v.items[0];
  const lines = [{ prepMin: main.prepMin, qty: uExtra > 0.8 ? 2 : 1 }];
  if (uExtra > 0.45 && extras.length > 0) lines.push({ prepMin: extras[Math.floor(uExtra * 997) % extras.length].prepMin, qty: 1 });
  return lines;
}

function runOne(key: SimRun['key'], arrivals: Arrival[], sets: StageSet[], durationMin: number, ai: boolean, dynamic: boolean): SimRun {
  const vendors: SimVendor[] = SEED_VENDORS.map((seed, index) => {
    const mains = seed.items.filter((i) => i.prepMin >= 2);
    return {
      seed,
      index,
      speed: 1,
      accept: DECLARED.accept,
      load: DECLARED.load,
      errors: [],
      orders: [],
      meanBase: mains.reduce((s, i) => s + i.prepMin, 0) / Math.max(1, mains.length),
    };
  });
  const stationsAt = (v: SimVendor, t: number) =>
    v.seed.id === 'smash-lab' && t >= 80 * MIN && t < 110 * MIN ? v.seed.stations - 1 : v.seed.stations;

  const completed: SimOrder[] = [];
  let lost = 0;
  let placed = 0;
  let maxQueue = 0;
  const imbalances: number[] = [];
  const series: SimRun['series'] = [];
  let memo = new Map<string, BandMemo>();
  let ranks = new Map<string, number>();
  let quotes = new Map<number, number>();

  const kitchen = (v: SimVendor) => v.orders.filter((o) => o.lockerAt === null);

  const estimate = (v: SimVendor, t: number, baseMin: number): { shown: number; raw: number } => {
    const active = kitchen(v);
    if (ai) {
      const slots = schedule(
        { stations: stationsAt(v, t), speed: v.speed, acceptMin: v.accept, loadMin: v.load, pausedUntil: null },
        active,
        t,
        { id: '__q', baseMin },
      );
      const raw = (slots.get('__q')!.lockerAt - t) / MIN;
      return { shown: calibrate(raw, errStats(v.errors.slice(-30))).p50, raw };
    }
    const aheadKitchen = active.filter((o) => o.status !== 'ready').length;
    const naive = DECLARED.accept + baseMin + (aheadKitchen / v.seed.stations) * v.meanBase + DECLARED.load;
    return { shown: naive, raw: naive };
  };
  const quote = (v: SimVendor, t: number, baseMin: number): number => estimate(v, t, baseMin).shown;

  const rerank = (t: number) => {
    quotes = new Map(vendors.map((v) => [v.index, quote(v, t, v.meanBase)]));
    const result = rankVendors(
      vendors.map((v) => ({
        id: v.seed.id,
        available: true,
        promoted: v.seed.id === SEED_PROMOTED,
        etaMin: quotes.get(v.index)!,
        orders15: v.orders.filter((o) => o.createdAt > t - 15 * MIN).length,
        fixedOrder: v.index,
      })),
      memo,
      dynamic,
    );
    memo = result.memo;
    ranks = new Map(result.ids.map((id, i) => [id, i]));
  };

  let next = 0;
  for (let t = 0; t < durationMin * MIN; t += DT) {
    if (Math.round(t / DT) % 4 === 0) rerank(t);

    // Sosirile din pasul ăsta.
    while (next < arrivals.length && arrivals[next].t < t + DT) {
      const a = arrivals[next++];
      const weights = vendors.map((v) => v.seed.popularity * positionWeight(ranks.get(v.seed.id) ?? 0));
      let v = pickWeighted(vendors, weights, a.uVendor)!;
      let lines = basketFor(v.seed, a.uMain, a.uExtra);
      let base = basketBaseMin(lines);
      let est = estimate(v, a.t, base);
      let q = est.shown;
      if (ai && q >= 12 && a.uAlt < 0.4) {
        const group = CATEGORY_GROUP[v.seed.category];
        const alt = vendors
          .filter((o) => o !== v && CATEGORY_GROUP[o.seed.category] === group)
          .map((o) => ({ o, eta: quotes.get(o.index) ?? 99 }))
          .filter((x) => x.eta <= q * 0.6 - 2)
          .sort((x, y) => x.eta - y.eta)[0];
        if (alt) {
          v = alt.o;
          lines = basketFor(v.seed, a.uMain, a.uExtra);
          base = basketBaseMin(lines);
          est = estimate(v, a.t, base);
          q = est.shown;
        }
      }
      if (q > 25 && a.uBalk < 0.6) {
        lost++;
        continue;
      }
      placed++;
      v.orders.push({
        id: `o${next}`,
        vendor: v.index,
        status: 'placed',
        createdAt: a.t,
        acceptedAt: null,
        preparingAt: null,
        readyAt: null,
        baseMin: base,
        predictedAt: a.t + q * MIN,
        rawPredictedAt: a.t + est.raw * MIN,
        trueDurMin: base * v.seed.trueSpeed * a.noise,
        trueAcceptMin: 0.3 + a.uAccept * 0.6,
        trueLoadMin: 0.6 + a.uLoad * 0.8,
        lockerAt: null,
        tenAt: null,
        tenSkip: q <= 12,
        tenFixedAt: a.t + (q - 10) * MIN,
      });
    }

    // Standurile lucrează.
    for (const v of vendors) {
      const stations = stationsAt(v, t);
      const active = kitchen(v);
      for (const o of active) {
        if (o.status === 'placed' && t >= o.createdAt + o.trueAcceptMin * MIN) {
          o.status = 'accepted';
          o.acceptedAt = t;
          if (ai) v.accept = ewma(v.accept, o.trueAcceptMin);
        } else if (o.status === 'preparing' && t >= o.preparingAt! + o.trueDurMin * MIN) {
          o.status = 'ready';
          o.readyAt = t;
          if (ai) v.speed = ewma(v.speed, (t - o.preparingAt!) / MIN / Math.max(0.5, o.baseMin));
        } else if (o.status === 'ready' && t >= o.readyAt! + o.trueLoadMin * MIN) {
          o.status = 'in_locker';
          o.lockerAt = t;
          v.errors.push((t - o.rawPredictedAt) / MIN);
          if (ai) v.load = ewma(v.load, o.trueLoadMin);
          completed.push(o);
        }
      }
      let preparing = active.filter((o) => o.status === 'preparing').length;
      const rush = active.length > 2 * stations;
      for (const o of active.filter((x) => x.status === 'accepted').sort((x, y) => x.acceptedAt! - y.acceptedAt!)) {
        if (preparing >= stations) break;
        o.status = 'preparing';
        o.preparingAt = t;
        if (rush) o.trueDurMin *= 1.3;
        preparing++;
      }

      // Notificarea de 10 minute.
      const pending = kitchen(v).filter((o) => o.tenAt === null && !o.tenSkip && o.status !== 'placed');
      if (pending.length > 0) {
        if (ai) {
          const slots = schedule(
            { stations, speed: v.speed, acceptMin: v.accept, loadMin: v.load, pausedUntil: null },
            kitchen(v),
            t,
          );
          const st = errStats(v.errors.slice(-30));
          for (const o of pending) {
            const raw = (slots.get(o.id)!.lockerAt - t) / MIN;
            if (calibrate(raw, st).p50 <= 10) o.tenAt = t;
          }
        } else {
          for (const o of pending) if (t >= o.tenFixedAt) o.tenAt = t;
        }
      }
    }

    // Cozile.
    const queues = vendors.map((v) => kitchen(v).length);
    const qMax = Math.max(...queues);
    const qMean = queues.reduce((s, x) => s + x, 0) / queues.length;
    maxQueue = Math.max(maxQueue, qMax);
    if (qMean >= 1) imbalances.push(qMax / qMean);
    if (Math.round(t / DT) % 20 === 0) series.push({ t: Math.round(t / MIN), maxQueue: qMax, meanQueue: Math.round(qMean * 10) / 10 });
  }

  const absErr = completed.map((o) => Math.abs((o.lockerAt! - o.predictedAt) / MIN)).sort((a, b) => a - b);
  const waits = completed.map((o) => (o.lockerAt! - o.createdAt) / MIN).sort((a, b) => a - b);
  const notified = completed.filter((o) => o.tenAt !== null);
  const hits = notified.filter((o) => Math.abs((o.lockerAt! - o.tenAt!) / MIN - 10) <= 3).length;
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const labels: Record<SimRun['key'], string> = {
    baseline: 'Fără AI · listă fixă',
    ai: 'Cu AI · listă fixă',
    ai_dynamic: 'Cu AI · listă dinamică',
  };
  return {
    key,
    label: labels[key],
    ai,
    dynamic,
    orders: placed,
    lost,
    meanAbsErr: r1(absErr.reduce((s, x) => s + x, 0) / Math.max(1, absErr.length)),
    p90AbsErr: r1(quantile(absErr, 0.9)),
    tenHitPct: Math.round((100 * hits) / Math.max(1, notified.length)),
    waitP50: r1(quantile(waits, 0.5)),
    waitP95: r1(quantile(waits, 0.95)),
    maxQueue,
    imbalance: r1(imbalances.reduce((s, x) => s + x, 0) / Math.max(1, imbalances.length)),
    perMin: r1(completed.length / durationMin),
    series,
  };
}

export function runBenchmark(opts: SimOptions = {}): SimReport {
  const seed = opts.seed ?? 2026;
  const durationMin = opts.durationMin ?? 240;
  const sets = simSets();
  const arrivals = makeArrivals(seed, durationMin, opts.baseRatePerMin ?? 1.8, sets);
  return {
    seed,
    durationMin,
    runs: [
      runOne('baseline', arrivals, sets, durationMin, false, false),
      runOne('ai', arrivals, sets, durationMin, true, false),
      runOne('ai_dynamic', arrivals, sets, durationMin, true, true),
    ],
    generatedAt: Date.now(),
  };
}
