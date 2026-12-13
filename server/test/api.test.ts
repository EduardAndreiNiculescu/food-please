import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { io, type Socket } from 'socket.io-client';
import type { NotifyPayload, Order, Quote, VendorLive } from '../../shared/types.ts';
import { createNibiruServer, type NibiruServer } from '../src/app.ts';
import { clock } from '../src/clock.ts';
import { config } from '../src/config.ts';

let server: NibiruServer;
let base = '';
let socket: Socket;
const notifications: NotifyPayload[] = [];
const DEVICE = 'test-device-1';

async function api<T>(method: string, path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: (await res.json()) as T };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('API cap-coadă', () => {
  before(async () => {
    server = createNibiruServer({ ...config, dbPath: ':memory:', quiet: true, panelDist: '/nu-exista' });
    const port = await server.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${port}`;
    socket = io(base, { transports: ['websocket'], query: { device: DEVICE } });
    socket.on('notify', (p: NotifyPayload) => notifications.push(p));
    await new Promise<void>((resolve) => socket.on('connect', () => resolve()));
  });

  after(async () => {
    socket.close();
    await server.close();
  });

  it('standurile vin ordonate, cu PROMOVAT primul', async () => {
    const { data } = await api<{ vendors: VendorLive[] }>('GET', '/vendors');
    assert.equal(data.vendors.length, 8);
    assert.equal(data.vendors[0].id, 'forno-450');
    assert.ok(data.vendors[0].promoted);
    const smash = data.vendors.find((v) => v.id === 'smash-lab')!;
    assert.ok(smash.etaMin >= 10, `Patty Club are coadă în demo: ${smash.etaMin} min`);
  });

  it('estimarea „dacă comanzi acum” are alternativă când standul e aglomerat', async () => {
    const { data } = await api<Quote>('POST', '/quote', { vendorId: 'smash-lab', items: [{ itemId: 'smash-lab-1', qty: 1 }] });
    assert.ok(data.etaMin >= 10);
    assert.ok(data.alternative, 'propune un stand mai rapid');
  });

  let order: Order;

  it('comanda se creează o singură dată, chiar cu retry', async () => {
    const body = {
      deviceId: DEVICE,
      customerName: 'Denis',
      vendorId: 'verde-bowl',
      items: [{ itemId: 'verde-bowl-1', qty: 1 }, { itemId: 'verde-bowl-6', qty: 1 }],
      idempotencyKey: 'test-key-0001',
      payment: { method: 'card', last4: '4242' },
    };
    const a = await api<Order>('POST', '/orders', body);
    const b = await api<Order>('POST', '/orders', body);
    assert.equal(a.status, 200);
    assert.equal(a.data.id, b.data.id);
    assert.equal(a.data.total, 4200 + 2200);
    assert.ok(a.data.etaMin !== null && a.data.etaAt !== null);
    order = a.data;
  });

  it('tranziție greșită → 409', async () => {
    const r = await api<{ error: string }>('POST', `/orders/${order.id}/action`, { action: 'ready' });
    assert.equal(r.status, 409);
    assert.equal(r.data.error, 'bad_transition');
  });

  it('drumul complet: acceptă → începe → gata → locker → notificare → deschide', async () => {
    let ready: Order | null = null;
    for (const action of ['accept', 'start', 'ready'] as const) {
      const r = await api<Order>('POST', `/orders/${order.id}/action`, { action });
      assert.equal(r.status, 200, action);
      ready = r.data;
    }
    const door = ready!.lockerNo;
    assert.ok(door !== null && door >= 1 && door <= 48, `numărul ușii: ${door}`);
    const loading = await api<Order>('POST', `/orders/${order.id}/load`);
    assert.equal(loading.data.lockerId, 'A1');
    assert.equal(loading.data.lockerNo, door, 'numărul ușii rămâne același');
    assert.ok(loading.data.loading);

    const cmd = await fetch(`${base}/api/lockers/A1/next-command?fmt=text`).then((r) => r.text());
    assert.match(cmd, /^cmd \S+ back 800 \d+$/);
    await fetch(`${base}/api/lockers/A1/ack?id=${cmd.split(' ')[1]}&ok=1`, { method: 'POST' });

    const loaded = await api<Order>('POST', `/orders/${order.id}/action`, { action: 'loaded' });
    assert.equal(loaded.data.status, 'in_locker');
    assert.ok(loaded.data.expiresAt);
    await wait(100);
    const readyNote = notifications.find((n) => n.kind === 'ready' && n.orderId === order.id);
    assert.ok(readyNote, 'notificarea „E în locker”');
    assert.match(readyNote.title, new RegExp(`lockerul ${door}\\b`), 'notificarea spune numărul ușii');

    const wrong = await api<{ error: string }>('POST', `/orders/${order.id}/open`, { deviceId: 'alt-telefon' });
    assert.equal(wrong.status, 403);
    const opened = await api<Order>('POST', `/orders/${order.id}/open`, { deviceId: DEVICE });
    assert.equal(opened.data.status, 'picked_up');
    const front = await fetch(`${base}/api/lockers/A1/next-command?fmt=text`).then((r) => r.text());
    assert.match(front, /front/);
  });

  it('anularea merge doar până acceptă standul; fiecare comandă primește altă ușă', async () => {
    const make = (n: number) =>
      api<Order>('POST', '/orders', {
        deviceId: `tel-${n}`,
        vendorId: 'mici-fum',
        items: [{ itemId: 'mici-fum-5', qty: 1 }],
        idempotencyKey: `test-door-${n}0000`,
        payment: { method: 'card' },
      });
    const first = await make(1);
    assert.equal(first.status, 200);
    assert.equal(first.data.customerName, 'Participant', 'numele nu mai e obligatoriu');
    const second = await make(2);
    for (const o of [first.data, second.data]) await api('POST', `/orders/${o.id}/action`, { action: 'accept' });

    const late = await api<{ error: string }>('POST', `/orders/${first.data.id}/cancel`, { deviceId: 'tel-1' });
    assert.equal(late.status, 409);
    assert.equal(late.data.error, 'too_late');
    await api('POST', `/orders/${first.data.id}/action`, { action: 'start' });
    const inPrep = await api<{ error: string }>('POST', `/orders/${first.data.id}/cancel`, { deviceId: 'tel-1' });
    assert.equal(inPrep.status, 409, 'nici în preparare');

    const doors: number[] = [];
    for (const o of [first.data, second.data]) {
      if (o.id === second.data.id) await api('POST', `/orders/${o.id}/action`, { action: 'start' });
      const r = await api<Order>('POST', `/orders/${o.id}/action`, { action: 'ready' });
      assert.ok(r.data.lockerNo !== null);
      doors.push(r.data.lockerNo!);
    }
    assert.notEqual(doors[0], doors[1]);
  });

  it('notificarea de 10 minute vine după „sari +5 min”', async () => {
    const created = await api<Order>('POST', '/orders', {
      deviceId: DEVICE,
      customerName: 'Denis',
      vendorId: 'smash-lab',
      items: [{ itemId: 'smash-lab-2', qty: 2 }],
      idempotencyKey: 'test-key-0002',
      payment: { method: 'card' },
    });
    await api('POST', `/orders/${created.data.id}/action`, { action: 'accept' });
    const before = notifications.length;
    let jumps = 0;
    while (!notifications.slice(before).some((n) => n.kind === 'ten') && jumps < 8) {
      await api('POST', '/demo/clock-jump', { minutes: 5 });
      server.ctx.notifier.tick();
      await wait(50);
      jumps++;
    }
    assert.ok(notifications.slice(before).some((n) => n.kind === 'ten' && n.orderId === created.data.id));
    clock.reset();
  });

  it('standul în pauză și telefonul blocat nu pot comanda', async () => {
    await api('POST', '/vendors/wok-stage/pause', { minutes: 10 });
    const paused = await api<{ error: string }>('POST', '/orders', {
      deviceId: 'alt', customerName: 'X', vendorId: 'wok-stage', items: [{ itemId: 'wok-stage-1', qty: 1 }], idempotencyKey: 'test-key-0003', payment: { method: 'card' },
    });
    assert.equal(paused.status, 409);
    const { data } = await api<{ vendors: VendorLive[] }>('GET', '/vendors');
    assert.equal(data.vendors.at(-1)!.id, 'wok-stage', 'standul în pauză coboară la final');

    await api('POST', '/devices/rau/block', { vendorId: 'dulce-drop', blocked: true });
    const blocked = await api<{ error: string }>('POST', '/orders', {
      deviceId: 'rau', customerName: 'X', vendorId: 'dulce-drop', items: [{ itemId: 'dulce-drop-1', qty: 1 }], idempotencyKey: 'test-key-0004', payment: { method: 'card' },
    });
    assert.equal(blocked.status, 403);
  });

  it('limita de comenzi active: refuz, alternativă și loc eliberat', async () => {
    const id = 'langoseria';
    const make = (n: number) =>
      api<Order & { error?: string }>('POST', '/orders', {
        deviceId: `limita-${n}`, vendorId: id, items: [{ itemId: `${id}-1`, qty: 1 }], idempotencyKey: `test-limita-${n}`, payment: { method: 'card' },
      });
    const live = async () => (await api<{ vendors: VendorLive[] }>('GET', '/vendors')).data.vendors;

    await api('POST', `/vendors/${id}/limit`, { maxActive: 2 });
    const a = await make(1);
    const b = await make(2);
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    const refused = await make(3);
    assert.equal(refused.status, 409);
    assert.equal(refused.data.error, 'vendor_full');
    assert.equal((await make(1)).data.id, a.data.id, 'retry-ul unei comenzi deja primite nu e refuzat');

    server.ctx.live.rerank(true);
    let list = await live();
    const full = list.find((v) => v.id === id)!;
    assert.ok(full.full && !full.available);
    assert.equal(full.queue, 2);
    assert.ok(list.filter((v) => v.available).every((v) => v.rank < full.rank), 'standurile libere sunt primele');

    const q = await api<Quote>('POST', '/quote', { vendorId: id, items: [{ itemId: `${id}-1`, qty: 1 }] });
    assert.ok(q.data.full);
    assert.ok(q.data.alternative && q.data.alternative.vendorId !== id);

    // Comenzile primite rămân la stand; locul se eliberează când una pleacă în locker.
    assert.equal((await api<Order>('GET', `/orders/${a.data.id}`)).data.vendorId, id);
    for (const action of ['accept', 'start', 'ready', 'loaded']) await api('POST', `/orders/${a.data.id}/action`, { action });
    assert.equal((await make(4)).status, 200);

    // O limită coborâtă sub ce e deja primit nu anulează nimic.
    const low = await api<VendorLive>('POST', `/vendors/${id}/limit`, { maxActive: 1 });
    assert.ok(low.data.full);
    assert.equal(low.data.queue, 2);
    const up = await api<VendorLive>('POST', `/vendors/${id}/limit`, { maxActive: 10 });
    assert.ok(up.data.available && !up.data.full);
    list = await live();
    assert.equal(list.find((v) => v.id === id)!.maxActive, 10);
  });

  it('PROMOVAT se mută dintr-un click', async () => {
    await api('POST', '/vendors/dulce-drop/promote', { promoted: true });
    const { data } = await api<{ vendors: VendorLive[] }>('GET', '/vendors');
    assert.equal(data.vendors[0].id, 'dulce-drop');
    assert.equal(data.vendors.filter((v) => v.promoted).length, 1);
  });

  it('incident scris liber → propunere → aplicare', async () => {
    const prop = await api<{ delta: number; stationsAfter: number }>('POST', '/vendors/shaorma-noptii/incident', { text: 'ne-a picat o plită 15 minute' });
    assert.equal(prop.data.delta, -1);
    assert.equal(prop.data.stationsAfter, 2);
    const applied = await api<VendorLive>('POST', '/vendors/shaorma-noptii/incident/apply', { delta: -1, minutes: 15, summary: 'test' });
    assert.equal(applied.data.stations, 2);
  });

  it('benchmark-ul are cele trei variante', async () => {
    const r = await api<{ runs: { key: string }[] }>('POST', '/sim/benchmark', { seed: 3 });
    assert.deepEqual(r.data.runs.map((x) => x.key), ['baseline', 'ai', 'ai_dynamic']);
  });

  it('sănătatea și validarea', async () => {
    const hl = await api<{ db: { ok: boolean } }>('GET', '/health');
    assert.ok(hl.data.db.ok);
    const bad = await api<{ error: string }>('POST', '/orders', { foo: 1 });
    assert.equal(bad.status, 400);
  });
});
