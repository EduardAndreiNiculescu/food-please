// Cifrele pentru deck: o seară simulată, fără AI vs cu AI vs cu AI și listă dinamică.
//   npm run bench               (seed 2026)
//   npm run bench -- 7          (alt seed)
import { runBenchmark } from '../src/engine/sim.ts';

const report = runBenchmark({ seed: Number(process.argv[2] ?? 2026), baseRatePerMin: 1.2 });
const rows = report.runs.map((r) => ({
  varianta: r.label,
  comenzi: r.orders,
  pierdute: r.lost,
  'eroare medie (min)': r.meanAbsErr,
  'eroare P90 (min)': r.p90AbsErr,
  'notif. 10 min în ±3': `${r.tenHitPct}%`,
  'așteptare P50': r.waitP50,
  'așteptare P95': r.waitP95,
  'coada maximă': r.maxQueue,
}));
console.log(`\n  SIMULARE · seed ${report.seed} · ${report.durationMin} min de festival\n`);
console.table(rows);
const [a, , c] = report.runs;
const pct = (x: number, y: number) => `${Math.round((100 * (y - x)) / x)}%`;
console.log(`  Eroarea estimării: ${a.meanAbsErr} → ${c.meanAbsErr} min (${pct(a.meanAbsErr, c.meanAbsErr)})`);
console.log(`  Așteptarea P95:    ${a.waitP95} → ${c.waitP95} min (${pct(a.waitP95, c.waitP95)})`);
console.log(`  Coada maximă:      ${a.maxQueue} → ${c.maxQueue} (${pct(a.maxQueue, c.maxQueue)})`);
console.log(`  Comenzi pierdute:  ${a.lost} → ${c.lost}\n`);
