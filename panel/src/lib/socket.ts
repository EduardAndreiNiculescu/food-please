// O singură conexiune Socket.io pentru tot panoul, cu reintrare automată în camere după reconectare.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { io, type Socket } from 'socket.io-client';
import { setServerNow } from './api';

let socket: Socket | null = null;
const rooms = { vendors: new Map<string, number>(), org: 0 };
const listeners = new Set<() => void>();

export function getSocket(): Socket {
  if (!socket) {
    socket = io({ transports: ['websocket'], reconnectionDelay: 500, reconnectionDelayMax: 3000 });
    socket.on('tick', (m: { now: number }) => setServerNow(m.now));
    socket.on('connect', () => {
      for (const vendor of rooms.vendors.keys()) socket!.emit('join', { vendor });
      if (rooms.org > 0) socket!.emit('join', { org: true });
      listeners.forEach((l) => l());
    });
    socket.on('disconnect', () => listeners.forEach((l) => l()));
  }
  return socket;
}

export function useConnected(): boolean {
  return useSyncExternalStore(
    (cb) => {
      getSocket();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => getSocket().connected,
  );
}

/** Intră în camera unui stand sau a organizatorului cât timp componenta e pe ecran. */
export function useRoom(room: { vendor?: string; org?: boolean }): void {
  const { vendor, org } = room;
  useEffect(() => {
    const s = getSocket();
    if (vendor) {
      rooms.vendors.set(vendor, (rooms.vendors.get(vendor) ?? 0) + 1);
      s.emit('join', { vendor });
    }
    if (org) {
      rooms.org++;
      s.emit('join', { org: true });
    }
    return () => {
      if (vendor) {
        const n = (rooms.vendors.get(vendor) ?? 1) - 1;
        if (n <= 0) {
          rooms.vendors.delete(vendor);
          s.emit('leave', { vendor });
        } else rooms.vendors.set(vendor, n);
      }
      if (org) {
        rooms.org = Math.max(0, rooms.org - 1);
        if (rooms.org === 0) s.emit('leave', { org: true });
      }
    };
  }, [vendor, org]);
}

/** Ascultă un eveniment; handler-ul poate fi o funcție nouă la fiecare randare. */
export function useSocketEvent<T>(event: string, handler: (data: T) => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const s = getSocket();
    const fn = (data: T) => ref.current(data);
    s.on(event, fn);
    return () => {
      s.off(event, fn);
    };
  }, [event]);
}

/** Rulează `fn` la fiecare reconectare (de exemplu, reîncarcă starea completă). */
export function useOnReconnect(fn: () => void): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const s = getSocket();
    let first = true;
    const onConnect = () => {
      if (first) {
        first = false;
        return;
      }
      ref.current();
    };
    if (s.connected) first = false;
    s.on('connect', onConnect);
    return () => {
      s.off('connect', onConnect);
    };
  }, []);
}
