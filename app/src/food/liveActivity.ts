// Ține Live Activity (ecranul blocat și Dynamic Island) la zi cu comanda activă.
// Trimitem doar etapa și intervalul; numărătoarea și bara le desenează iOS singur, fără push.
import { sendLiveActivity } from '../native';
import { livePayload, type LivePayload } from './livePayload';
import { activeOrders, useFood } from './store';

/** Cheia după care decidem dacă trimitem din nou: ignorăm mutările mici ale estimării (sub 20 s). */
function keyOf(p: LivePayload): string {
  const { endAt, startAt, ...rest } = p;
  return JSON.stringify({ ...rest, s: startAt ? Math.round(startAt / 20_000) : 0, e: endAt ? Math.round(endAt / 20_000) : 0 });
}

export function startLiveActivitySync(): () => void {
  let lastKey = '';
  let lastOrderId: string | null = null;

  const sync = () => {
    const s = useFood.getState();
    let current = activeOrders(s.orders)[0];
    // Comanda tocmai s-a terminat: trimitem starea finală („Poftă bună!”), nu ștergem pur și simplu activitatea.
    if (!current && lastOrderId && s.orders[lastOrderId]) current = s.orders[lastOrderId];
    const payload = livePayload(current, s);
    const key = keyOf(payload);
    if (key === lastKey) return;
    lastKey = key;
    // Ținem minte și comanda terminată, ca starea finală să rămână până o închide iOS (2 minute).
    lastOrderId = payload.phase === 'none' ? null : payload.orderId ?? null;
    sendLiveActivity(JSON.stringify(payload));
  };

  sync();
  return useFood.subscribe((s, prev) => {
    if (s.orders !== prev.orders || s.lang !== prev.lang) sync();
  });
}
