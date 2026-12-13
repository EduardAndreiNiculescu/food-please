// Reface baza de demo: prin serverul pornit, dacă răspunde; altfel direct în fișier.
import { config } from '../src/config.ts';
import { Db } from '../src/db.ts';
import { seed } from '../src/seed.ts';

const url = process.env.NIBIRU_URL ?? `http://localhost:${config.port}`;
try {
  const res = await fetch(`${url}/api/demo/reset`, { method: 'POST', signal: AbortSignal.timeout(2000) });
  if (!res.ok) throw new Error(String(res.status));
  console.log(`  Demo resetat prin serverul de la ${url}.`);
} catch {
  const db = new Db(config.dbPath);
  seed(db, Date.now(), { demoQueue: true });
  db.close();
  console.log(`  Serverul nu răspunde; am refăcut direct baza ${config.dbPath}.`);
}
