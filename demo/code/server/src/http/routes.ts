// API-ul REST, totul sub /api. Validare cu zod, erori ca JSON {error, message}.
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { LOCKER_ZONE, SEED_VENDORS } from '../../../shared/seed.ts';
import { ACTIVE_STATUSES, type OrgOverview, type SimReport } from '../../../shared/types.ts';
import { clock } from '../clock.ts';
import { MIN, quantile } from '../engine/eta.ts';
import { runBenchmark } from '../engine/sim.ts';
import { menu, orderRows, orders as loadOrders, stageSets, vendorRow } from '../repo.ts';
import { seed } from '../seed.ts';
import { HttpError, getFlags, setFlag, type Ctx } from '../services/context.ts';
import { health } from '../services/health.ts';
import { parseIncidentRules } from '../services/llm.ts';
import type { Realtime } from './realtime.ts';

const id = z.string().min(1).max(100);
const lines = z.array(z.object({ itemId: id, qty: z.number().int().min(1).max(10) })).min(1).max(20);

const schemas = {
  order: z.object({
    deviceId: id,
    customerName: z.string().max(60).default('Participant'),
    vendorId: id,
    items: lines,
    idempotencyKey: z.string().min(8).max(100),
    lang: z.enum(['ro', 'en']).optional(),
    payment: z.object({ method: z.literal('card'), last4: z.string().max(4).optional() }),
  }),
  quote: z.object({ vendorId: id, items: z.array(z.object({ itemId: id, qty: z.number().int().min(1).max(10) })).max(20).default([]) }),
  action: z.object({ action: z.enum(['accept', 'reject', 'start', 'ready', 'loaded']) }),
  device: z.object({ deviceId: id }),
  flag: z.object({ flagged: z.boolean(), reason: z.string().max(200).nullable().optional() }),
  register: z.object({ pushToken: z.string().max(200).nullable().optional(), lang: z.enum(['ro', 'en']).optional(), name: z.string().max(60).optional() }),
  block: z.object({ vendorId: id, blocked: z.boolean() }),
  pause: z.object({ minutes: z.number().int().min(0).max(240) }),
  stations: z.object({ stations: z.number().int().min(1).max(12) }),
  limit: z.object({ maxActive: z.number().int().min(1).max(50) }),
  open: z.object({ isOpen: z.boolean() }),
  promote: z.object({ promoted: z.boolean(), minutes: z.number().int().min(1).max(600).optional() }),
  incident: z.object({ text: z.string().min(2).max(300) }),
  incidentApply: z.object({ delta: z.number().int().min(-5).max(5), minutes: z.number().int().min(0).max(240), summary: z.string().max(200) }),
  door: z.object({ door: z.enum(['front', 'back']) }),
  flagKey: z.object({ key: z.enum(['dynamicRanking', 'alternatives', 'llm', 'push', 'liveSim']), value: z.boolean() }),
  jump: z.object({ minutes: z.number().min(-60).max(120) }),
  live: z.object({ running: z.boolean(), ratePerMin: z.number().min(1).max(120).optional() }),
  bench: z.object({ seed: z.number().int().optional(), baseRatePerMin: z.number().min(0.2).max(6).optional() }),
};

type Handler = (req: Request, res: Response) => unknown;
const h = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  try {
    const out = fn(req, res);
    if (out instanceof Promise) out.then((v) => !res.headersSent && res.json(v)).catch(next);
    else if (!res.headersSent) res.json(out);
  } catch (err) {
    next(err);
  }
};

const p = (req: Request, name: string) => String(req.params[name]);

export function apiRouter(ctx: Ctx, realtime: Realtime): express.Router {
  const r = express.Router();
  const { db, live, orders, lockers, bots, llm } = ctx;
  let lastBenchmark: SimReport | null = null;

  r.use((_req, res, next) => {
    res.setHeader('X-Now', String(clock.now()));
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  r.get('/config', h(() => ({ now: clock.now(), flags: getFlags(db), push: { configured: ctx.apns.configured }, lockerZone: LOCKER_ZONE, sets: stageSets(db) })));
  r.get('/health', h(() => health(ctx)));
  r.get('/stages', h(() => stageSets(db)));

  // Standurile
  r.get('/vendors', h(() => ({ vendors: live.vendors, now: clock.now() })));
  r.get('/vendors/:id', h((req) => {
    const v = live.vendors.find((x) => x.id === p(req, 'id'));
    if (!v) throw new HttpError(404, 'vendor_not_found', 'Standul nu există.');
    return { vendor: v, menu: menu(db, v.id) };
  }));
  r.get('/vendors/:id/menu', h((req) => menu(db, p(req, 'id'))));
  r.get('/vendors/:id/orders', h((req) => {
    const scope = req.query.scope === 'today' ? 'today' : 'active';
    const where =
      scope === 'active'
        ? `o.vendor_id = ? AND (o.status IN ('placed','accepted','preparing','ready','in_locker') OR (o.status = 'expired' AND o.closed_at IS NULL) OR o.closed_at > ?) ORDER BY o.created_at`
        : 'o.vendor_id = ? AND o.created_at > ? ORDER BY o.created_at DESC';
    const since = scope === 'active' ? clock.now() - 20 * MIN : clock.now() - 12 * 60 * MIN;
    return loadOrders(db, orderRows(db, where, p(req, 'id'), since));
  }));
  r.post('/vendors/:id/pause', h((req) => {
    const { minutes } = schemas.pause.parse(req.body);
    db.run('UPDATE vendors SET paused_until = ? WHERE id = ?', minutes === 0 ? null : clock.now() + minutes * MIN, p(req, 'id'));
    return vendorChanged(ctx, p(req, 'id'));
  }));
  r.post('/vendors/:id/open', h((req) => {
    const { isOpen } = schemas.open.parse(req.body);
    db.run('UPDATE vendors SET is_open = ? WHERE id = ?', isOpen ? 1 : 0, p(req, 'id'));
    return vendorChanged(ctx, p(req, 'id'));
  }));
  r.post('/vendors/:id/stations', h((req) => {
    const { stations } = schemas.stations.parse(req.body);
    db.run('UPDATE vendors SET stations = ? WHERE id = ?', stations, p(req, 'id'));
    return vendorChanged(ctx, p(req, 'id'));
  }));
  r.post('/vendors/:id/limit', h((req) => {
    const { maxActive } = schemas.limit.parse(req.body);
    db.run('UPDATE vendors SET max_active = ? WHERE id = ?', maxActive, p(req, 'id'));
    return vendorChanged(ctx, p(req, 'id'));
  }));
  r.post('/vendors/:id/promote', h((req) => {
    const { promoted, minutes } = schemas.promote.parse(req.body);
    db.tx(() => {
      if (promoted) {
        db.run('UPDATE vendors SET promoted = 0, promoted_until = NULL');
        db.run('UPDATE vendors SET promoted = 1, promoted_until = ? WHERE id = ?', minutes ? clock.now() + minutes * MIN : null, p(req, 'id'));
      } else {
        db.run('UPDATE vendors SET promoted = 0, promoted_until = NULL WHERE id = ?', p(req, 'id'));
      }
    });
    return vendorChanged(ctx, p(req, 'id'));
  }));
  r.post('/vendors/:id/incident', h(async (req) => {
    const { text } = schemas.incident.parse(req.body);
    const v = vendorRow(db, p(req, 'id'));
    if (!v) throw new HttpError(404, 'vendor_not_found', 'Standul nu există.');
    const useLlm = getFlags(db).llm;
    const proposal = useLlm ? await llm.parseIncident(text, v) : parseIncidentRules(text);
    const after = Math.max(1, Math.min(12, v.stations + proposal.delta));
    return { ...proposal, stationsBefore: v.stations, stationsAfter: after };
  }));
  r.post('/vendors/:id/incident/apply', h((req) => {
    const { delta, minutes, summary } = schemas.incidentApply.parse(req.body);
    const v = vendorRow(db, p(req, 'id'));
    if (!v) throw new HttpError(404, 'vendor_not_found', 'Standul nu există.');
    const now = clock.now();
    const after = Math.max(1, Math.min(12, v.stations + delta));
    db.run('UPDATE vendors SET stations = ? WHERE id = ?', after, v.id);
    db.run(
      'INSERT INTO vendor_events (vendor_id, kind, payload, created_at, until_at) VALUES (?, ?, ?, ?, ?)',
      v.id, 'incident', JSON.stringify({ summary, restoreTo: v.stations }), now, minutes > 0 && delta < 0 ? now + minutes * MIN : null,
    );
    return vendorChanged(ctx, v.id);
  }));

  r.post('/quote', h((req) => {
    const body = schemas.quote.parse(req.body);
    if (!vendorRow(db, body.vendorId)) throw new HttpError(404, 'vendor_not_found', 'Standul nu există.');
    return live.quote(body.vendorId, body.items);
  }));

  // Comenzile
  r.post('/orders', h((req) => {
    const body = schemas.order.parse(req.body);
    return orders.create({ ...body, isSim: false });
  }));
  r.get('/orders', h((req) => {
    const device = typeof req.query.device === 'string' ? req.query.device : '';
    if (!device) throw new HttpError(400, 'bad_request', 'Lipsește parametrul device.');
    return loadOrders(db, orderRows(db, 'o.device_id = ? ORDER BY o.created_at DESC LIMIT 30', device));
  }));
  r.get('/orders/:id', h((req) => orders.get(p(req, 'id'))));
  r.post('/orders/:id/action', h((req) => orders.act(p(req, 'id'), schemas.action.parse(req.body).action)));
  r.post('/orders/:id/load', h((req) => orders.load(p(req, 'id'))));
  r.post('/orders/:id/retrieve', h((req) => orders.retrieve(p(req, 'id'))));
  r.post('/orders/:id/open', h((req) => orders.customerOpen(p(req, 'id'), schemas.device.parse(req.body).deviceId)));
  r.post('/orders/:id/cancel', h((req) => orders.customerCancel(p(req, 'id'), schemas.device.parse(req.body).deviceId)));
  r.post('/orders/:id/flag', h((req) => {
    const { flagged, reason } = schemas.flag.parse(req.body);
    return orders.flag(p(req, 'id'), flagged, reason ?? null);
  }));
  r.post('/orders/:id/explain', h(async (req) => {
    const o = orders.get(p(req, 'id'));
    const v = live.vendors.find((x) => x.id === o.vendorId);
    const fallback = o.etaReason ?? 'Nu am încă o estimare pentru comanda asta.';
    if (!getFlags(db).llm) return { text: fallback, source: 'rules' };
    return llm.explain(
      { comanda: o.code, status: o.status, minute_ramase: o.etaMin, interval: [o.etaMin, o.etaMaxMin], motiv: o.etaReason, posturi: v?.stations, coada: v?.queue, viteza_invatata: v?.learnedSpeed },
      fallback,
    );
  }));

  // Telefoanele
  r.post('/devices/:id/register', h((req) => {
    const body = schemas.register.parse(req.body);
    db.run(
      `INSERT INTO devices (id, push_token, lang, name, last_seen_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET push_token = COALESCE(excluded.push_token, devices.push_token), lang = excluded.lang,
         name = COALESCE(excluded.name, devices.name), last_seen_at = excluded.last_seen_at`,
      p(req, 'id'), body.pushToken ?? null, body.lang ?? 'ro', body.name ?? null, clock.now(),
    );
    const row = db.get<{ push_token: string | null }>('SELECT push_token FROM devices WHERE id = ?', p(req, 'id'));
    return { push: ctx.apns.configured && !!row?.push_token };
  }));
  r.post('/devices/:id/block', h((req) => {
    const { vendorId, blocked } = schemas.block.parse(req.body);
    orders.block(vendorId, p(req, 'id'), blocked);
    return { blocked };
  }));
  r.get('/devices/:id/blocked', h((req) => ({ blocked: orders.isBlocked(String(req.query.vendor ?? ''), p(req, 'id')) })));

  // Lockerele și ESP32
  r.get('/lockers', h(() => lockers.list()));
  r.post('/lockers/:id/open', h((req) => {
    lockers.open(p(req, 'id'), schemas.door.parse(req.body).door, 'manual');
    return { ok: true };
  }));
  r.get('/lockers/:id/next-command', (req, res) => {
    const cmd = lockers.nextCommand(p(req, 'id'));
    if (req.query.fmt === 'text') {
      res.type('text/plain').send(cmd ? `cmd ${cmd.id} ${cmd.door} ${cmd.pulseMs} ${cmd.ageMs}` : 'none');
      return;
    }
    res.json(cmd);
  });
  r.post('/lockers/:id/ack', (req, res) => {
    const cmdId = String(req.query.id ?? req.body?.id ?? '');
    const ok = String(req.query.ok ?? req.body?.ok ?? '1') !== '0';
    lockers.ack(p(req, 'id'), cmdId, ok);
    res.type('text/plain').send('ok');
  });
  r.post('/lockers/:id/heartbeat', (req, res) => {
    const rssi = Number(req.query.rssi ?? req.body?.rssi);
    lockers.heartbeat(p(req, 'id'), Number.isFinite(rssi) ? rssi : null);
    res.type('text/plain').send('ok');
  });
  r.post('/lockers/:id/door', (req, res) => {
    const door = String(req.query.door ?? req.body?.door) === 'back' ? 'back' : 'front';
    const state = String(req.query.state ?? req.body?.state) === 'closed' ? 'closed' : 'open';
    lockers.doorEvent(p(req, 'id'), door, state);
    res.type('text/plain').send('ok');
  });

  // Organizatorul
  r.get('/org/overview', h((): OrgOverview => {
    const now = clock.now();
    const active = db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM orders WHERE status IN (${ACTIVE_STATUSES.map(() => '?').join(',')})`, ...ACTIVE_STATUSES)?.n ?? 0;
    const inLocker = db.get<{ n: number }>("SELECT COUNT(*) AS n FROM orders WHERE status = 'in_locker'")?.n ?? 0;
    const waits = db
      .all<{ w: number }>('SELECT (in_locker_at - created_at) / 60000.0 AS w FROM orders WHERE in_locker_at > ?', now - 60 * MIN)
      .map((x) => x.w);
    const errs = db
      .all<{ e: number }>('SELECT ABS(COALESCE(shown_err_min, err_min)) AS e FROM eta_errors WHERE order_id IS NOT NULL ORDER BY id DESC LIMIT 100')
      .map((x) => x.e)
      .sort((a, b) => a - b);
    const done = db.get<{ n: number }>("SELECT COUNT(*) AS n FROM orders WHERE status = 'picked_up'")?.n ?? 0;
    // Sub 5 comenzi terminate, o medie a erorii nu spune nimic.
    const enough = errs.length >= 5;
    const r1 = (x: number) => Math.round(x * 10) / 10;
    return {
      vendors: live.vendors,
      lockers: lockers.list(),
      flags: getFlags(db),
      sets: stageSets(db),
      stats: {
        activeOrders: active,
        inLocker,
        avgWaitMin: waits.length ? r1(waits.reduce((s, x) => s + x, 0) / waits.length) : null,
        etaErrMean: enough ? r1(errs.reduce((s, x) => s + x, 0) / errs.length) : null,
        etaErrP90: enough ? r1(quantile(errs, 0.9)) : null,
        completedToday: done,
      },
      sim: bots.status(),
      clockOffsetMin: clock.offsetMin(),
    };
  }));
  r.post('/flags', h((req) => {
    const { key, value } = schemas.flagKey.parse(req.body);
    const flags = setFlag(db, key, value);
    realtime.org('flags', flags);
    live.rerank(true);
    return flags;
  }));
  r.post('/demo/reset', h(() => {
    seed(db, Date.now(), { demoQueue: true });
    clock.reset();
    live.reset();
    live.recomputeAll();
    live.rerank(true);
    realtime.broadcast('reset', { now: clock.now() });
    return { ok: true };
  }));
  r.post('/demo/clock-jump', h((req) => {
    const { minutes } = schemas.jump.parse(req.body);
    clock.jump(minutes);
    live.recomputeAll();
    ctx.notifier.tick();
    orders.expireDue();
    realtime.broadcast('tick', { now: clock.now() });
    return { offsetMin: clock.offsetMin(), now: clock.now() };
  }));

  // Simularea
  r.get('/sim/live', h(() => bots.status()));
  r.post('/sim/live', h((req) => {
    const { running, ratePerMin } = schemas.live.parse(req.body);
    return bots.setLive(running, ratePerMin);
  }));
  r.get('/sim/benchmark', h(() => lastBenchmark));
  r.post('/sim/benchmark', h((req) => {
    const opts = schemas.bench.parse(req.body ?? {});
    lastBenchmark = runBenchmark({ seed: opts.seed, baseRatePerMin: opts.baseRatePerMin ?? 1.2 });
    return lastBenchmark;
  }));
  r.get('/seed/vendors', h(() => SEED_VENDORS.map((v) => ({ id: v.id, name: v.name }))));

  r.use((_req, _res, next) => next(new HttpError(404, 'not_found', 'Ruta nu există.')));
  return r;
}

function vendorChanged(ctx: Ctx, vendorId: string) {
  ctx.live.recomputeVendor(vendorId);
  const list = ctx.live.rerank(true);
  return list.find((v) => v.id === vendorId) ?? null;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  if (err instanceof z.ZodError) {
    const issue = err.issues[0];
    res.status(400).json({ error: 'bad_request', message: `Date nevalide: ${issue?.path.join('.') || 'cerere'} – ${issue?.message ?? ''}` });
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: 'bad_json', message: 'JSON nevalid.' });
    return;
  }
  console.error('[api]', err);
  res.status(500).json({ error: 'server', message: 'Eroare pe server. Mai încearcă o dată.' });
}
