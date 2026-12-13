// socket.io-client pentru demo: evenimentele vin direct de la motorul din pagina părinte.
export function io(a, b) {
  const query = (typeof a === 'object' ? a : b)?.query ?? {};
  const ls = new Map(), rooms = new Set(['public']);
  if (query.device) rooms.add(`device:${query.device}`);
  const fire = (e, d) => [...(ls.get(e) ?? [])].forEach((f) => f(d));
  const eng = () => window.parent.__engine;
  const s = { connected: false,
    on(e, f) { (ls.get(e) ?? ls.set(e, new Set()).get(e)).add(f); return s; },
    off(e, f) { ls.get(e)?.delete(f); return s; },
    removeAllListeners() { ls.clear(); return s; },
    connect() { eng().clients.add(c); s.connected = true; setTimeout(() => fire('connect')); return s; },
    disconnect() { eng().clients.delete(c); s.connected = false; return s; },
    emit(e, m) { for (const k of [m?.vendor && `vendor:${m.vendor}`, m?.org && 'org'].filter(Boolean)) e === 'join' ? rooms.add(k) : e === 'leave' && rooms.delete(k); return s; },
  };
  const c = { rooms, fire };
  window.parent.__ready.then(() => s.connect());
  return s;
}
