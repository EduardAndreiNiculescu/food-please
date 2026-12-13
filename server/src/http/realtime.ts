// Timpul real: Socket.io, cu camere pe telefon, stand și organizator.
// Actualizările dese se grupează (o comandă schimbată de 5 ori în 250 ms pleacă o singură dată).
import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { Locker, NotifyPayload, Order, VendorLive } from '../../../shared/types.ts';
import { clock } from '../clock.ts';
import type { Emitter, Presence } from '../services/context.ts';

const ORDER_FLUSH_MS = 250;
const VENDORS_FLUSH_MS = 500;

const one = (v: unknown): string | null => {
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === 'string' && s.length > 0 && s.length < 100 ? s : null;
};

export class Realtime implements Emitter {
  readonly io: Server;
  private orders = new Map<string, Order>();
  private ordersTimer: NodeJS.Timeout | null = null;
  private vendorsList: VendorLive[] | null = null;
  private vendorsTimer: NodeJS.Timeout | null = null;

  constructor(http: HttpServer, presence: Presence) {
    this.io = new Server(http, { serveClient: false, pingInterval: 10_000, pingTimeout: 6_000, cors: { origin: true } });
    this.io.on('connection', (socket) => {
      const q = socket.handshake.query;
      const device = one(q.device);
      socket.join('public');
      if (device) {
        socket.join(`device:${device}`);
        presence.connect(device);
      }
      const vendor = one(q.vendor);
      if (vendor) socket.join(`vendor:${vendor}`);
      if (one(q.org)) socket.join('org');
      socket.emit('tick', { now: clock.now() });

      socket.on('join', (msg: { vendor?: string; org?: boolean }) => {
        if (msg?.vendor) socket.join(`vendor:${msg.vendor}`);
        if (msg?.org) socket.join('org');
      });
      socket.on('leave', (msg: { vendor?: string; org?: boolean }) => {
        if (msg?.vendor) socket.leave(`vendor:${msg.vendor}`);
        if (msg?.org) socket.leave('org');
      });
      socket.on('app:state', (msg: { state?: string }) => {
        if (device) presence.setForeground(device, msg?.state === 'active');
      });
      socket.on('disconnect', () => {
        if (device) presence.disconnect(device);
      });
    });
  }

  order(o: Order): void {
    this.orders.set(o.id, o);
    if (!this.ordersTimer) this.ordersTimer = setTimeout(() => this.flushOrders(), ORDER_FLUSH_MS);
  }

  private flushOrders(): void {
    this.ordersTimer = null;
    const batch = [...this.orders.values()];
    this.orders.clear();
    for (const o of batch) {
      const rooms = [`vendor:${o.vendorId}`, 'org'];
      if (!o.isSim) rooms.push(`device:${o.deviceId}`);
      this.io.to(rooms).emit('order', o);
    }
  }

  vendors(list: VendorLive[]): void {
    this.vendorsList = list;
    if (!this.vendorsTimer) {
      this.vendorsTimer = setTimeout(() => {
        this.vendorsTimer = null;
        if (this.vendorsList) this.io.to('public').emit('vendors', this.vendorsList);
        this.vendorsList = null;
      }, VENDORS_FLUSH_MS);
    }
  }

  locker(l: Locker): void {
    const rooms = ['org'];
    if (l.vendorId) rooms.push(`vendor:${l.vendorId}`);
    this.io.to(rooms).emit('locker', l);
  }

  notify(deviceId: string, payload: NotifyPayload): void {
    this.io.to(`device:${deviceId}`).emit('notify', payload);
  }

  org(event: string, payload: unknown): void {
    this.io.to('org').emit(event, payload);
  }

  broadcast(event: string, payload: unknown): void {
    this.io.to('public').emit(event, payload);
  }

  socketCount(): number {
    return this.io.engine.clientsCount;
  }

  close(): void {
    if (this.ordersTimer) clearTimeout(this.ordersTimer);
    if (this.vendorsTimer) clearTimeout(this.vendorsTimer);
    this.io.close();
  }
}
