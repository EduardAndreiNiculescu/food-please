// Asamblează serverul: baza, serviciile, API-ul, timpul real, panoul și buclele de fundal.
import { existsSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import path from 'node:path';
import express from 'express';
import { clock } from './clock.ts';
import type { Config } from './config.ts';
import { Db } from './db.ts';
import { apiRouter, errorHandler } from './http/routes.ts';
import { Realtime } from './http/realtime.ts';
import { isEmpty, seed, syncCatalog } from './seed.ts';
import { Apns } from './services/apns.ts';
import { Bots } from './services/bots.ts';
import { Presence, type Ctx } from './services/context.ts';
import { checkInternet } from './services/health.ts';
import { Live } from './services/live.ts';
import { Llm } from './services/llm.ts';
import { Lockers } from './services/lockers.ts';
import { Notifier } from './services/notifier.ts';
import { Orders } from './services/orders.ts';

export interface NibiruServer {
  ctx: Ctx;
  http: Server;
  realtime: Realtime;
  listen(port: number, host?: string): Promise<number>;
  close(): Promise<void>;
}

export function createNibiruServer(cfg: Config): NibiruServer {
  const db = new Db(cfg.dbPath);
  if (isEmpty(db)) seed(db, clock.now(), { demoQueue: true });
  else syncCatalog(db);

  const ctx = { cfg, db, presence: new Presence(), startedAt: Date.now() } as Ctx;
  ctx.apns = new Apns(cfg.apns);
  ctx.llm = new Llm(cfg.llm);
  ctx.live = new Live(ctx);
  ctx.orders = new Orders(ctx);
  ctx.lockers = new Lockers(ctx);
  ctx.notifier = new Notifier(ctx);
  ctx.bots = new Bots(ctx);

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '8kb' }));

  const http = createServer(app);
  const realtime = new Realtime(http, ctx.presence);
  ctx.emit = realtime;

  app.use('/api', apiRouter(ctx, realtime));
  const index = path.join(cfg.panelDist, 'index.html');
  if (existsSync(index)) {
    app.use(express.static(cfg.panelDist, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) return next();
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(index);
    });
  } else {
    app.get('/', (_req, res) => {
      res.type('html').send('<h1>Nibiru Food</h1><p>Serverul merge. Panoul nu e construit: rulează <code>npm run build</code> în <code>panel/</code>.</p>');
    });
  }
  app.use(errorHandler);

  ctx.live.recomputeAll();

  const timers: NodeJS.Timeout[] = [];
  const every = (ms: number, name: string, fn: () => void | Promise<void>) => {
    timers.push(
      setInterval(() => {
        try {
          const out = fn();
          if (out instanceof Promise) out.catch((err) => console.error(`[${name}]`, err));
        } catch (err) {
          console.error(`[${name}]`, err);
        }
      }, ms),
    );
  };

  if (!cfg.quiet) {
    every(1_000, 'bots', () => ctx.bots.tick(1_000));
    every(5_000, 'notifier', () => ctx.notifier.tick());
    every(10_000, 'rerank', () => {
      ctx.live.rerank();
      realtime.broadcast('tick', { now: clock.now() });
    });
    every(15_000, 'recompute', () => {
      for (const v of ctx.live.vendors) ctx.live.recomputeVendor(v.id);
      ctx.orders.expireDue();
      restoreIncidents(ctx);
    });
    every(30_000, 'internet', () => checkInternet());
    void checkInternet();
  }

  return {
    ctx,
    http,
    realtime,
    listen(port, host = '0.0.0.0') {
      return new Promise((resolve, reject) => {
        http.once('error', reject);
        http.listen(port, host, () => {
          const addr = http.address();
          resolve(typeof addr === 'object' && addr ? addr.port : port);
        });
      });
    },
    async close() {
      for (const t of timers) clearInterval(t);
      ctx.live.stop();
      realtime.close();
      ctx.apns.close();
      await new Promise<void>((resolve) => http.close(() => resolve()));
      db.close();
    },
  };
}

/** Incidentele temporare („un grătar căzut 30 de minute”) se termină singure. */
function restoreIncidents(ctx: Ctx): void {
  const now = clock.now();
  const due = ctx.db.all<{ id: number; vendor_id: string; payload: string }>(
    "SELECT id, vendor_id, payload FROM vendor_events WHERE kind = 'incident' AND until_at IS NOT NULL AND until_at <= ?",
    now,
  );
  for (const e of due) {
    const { restoreTo } = JSON.parse(e.payload) as { restoreTo?: number };
    if (restoreTo) ctx.db.run('UPDATE vendors SET stations = ? WHERE id = ?', restoreTo, e.vendor_id);
    ctx.db.run('UPDATE vendor_events SET until_at = NULL WHERE id = ?', e.id);
    ctx.live.recomputeVendor(e.vendor_id);
  }
  if (due.length > 0) ctx.live.rerank(true);
}
