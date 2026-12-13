// Notificările locale (react-native-notify-kit). Push-ul APNs îl trimite serverul; aici afișăm
// ce vine pe socket și programăm „~10 minute” pe telefon când nu avem push.
import notifee, { AuthorizationStatus, EventType, TriggerType } from 'react-native-notify-kit';
import type { Order } from '../shared/types';
import { serverNow, useFood } from './store';
import { STRINGS } from './strings';

let granted: boolean | null = null;
const tenScheduledAt = new Map<string, number>();

export async function ensurePermission(): Promise<boolean> {
  if (granted) return true;
  try {
    const s = await notifee.requestPermission();
    granted = s.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
  } catch {
    granted = false;
  }
  return granted;
}

export async function show(id: string, title: string, body: string, orderId: string): Promise<void> {
  try {
    await notifee.displayNotification({
      id,
      title,
      body,
      data: { orderId },
      ios: { sound: 'default', foregroundPresentationOptions: { banner: true, list: true, sound: true, badge: false } },
    });
  } catch {
    useFood.getState().showToast(`${title} · ${body}`, 'info');
  }
}

/** Afișează o notificare venită de la server, o singură dată. */
export function deliver(kind: string, orderId: string, title: string, body: string): void {
  const key = `${orderId}:${kind}`;
  const { notified, patch } = useFood.getState();
  if (notified[key]) return;
  const local = tenScheduledAt.get(orderId);
  if (kind === 'ten' && local && Date.now() >= local - 5_000) return;
  patch({ notified: { ...notified, [key]: Date.now() } });
  if (kind === 'ten') void cancelTen(orderId);
  void show(key, title, body, orderId);
}

/** Fără push: programăm local „~10 minute” și o reprogramăm la fiecare estimare nouă. */
export async function syncTen(o: Order): Promise<void> {
  const { pushEnabled, notified, lang } = useFood.getState();
  const kitchen = o.status === 'accepted' || o.status === 'preparing' || o.status === 'ready';
  if (pushEnabled || !kitchen || o.etaAt === null || notified[`${o.id}:ten`]) {
    if (!kitchen) await cancelTen(o.id);
    return;
  }
  if (o.acceptedAt !== null && o.etaAt - o.acceptedAt <= 12 * 60_000) return;
  const offset = serverNow() - Date.now();
  const fireAt = o.etaAt - offset - 10 * 60_000;
  if (fireAt < Date.now() + 5_000) return;
  const prev = tenScheduledAt.get(o.id);
  if (prev && Math.abs(prev - fireAt) < 20_000) return;
  tenScheduledAt.set(o.id, fireAt);
  const t = STRINGS[lang];
  try {
    await notifee.createTriggerNotification(
      {
        id: `${o.id}:ten`,
        title: `${o.vendorName} · ${t.readyIn} ~10 ${t.min}`,
        body: lang === 'en' ? 'Finish the song and head to the lockers.' : 'Termină piesa și pornește spre lockere.',
        data: { orderId: o.id },
        ios: { sound: 'default', foregroundPresentationOptions: { banner: true, list: true, sound: true, badge: false } },
      },
      { type: TriggerType.TIMESTAMP, timestamp: fireAt },
    );
  } catch {
    tenScheduledAt.delete(o.id);
  }
}

export async function cancelTen(orderId: string): Promise<void> {
  tenScheduledAt.delete(orderId);
  try {
    await notifee.cancelTriggerNotification(`${orderId}:ten`);
  } catch {
    // nu era programată
  }
}

export function onPress(handler: (orderId: string) => void): () => void {
  return notifee.onForegroundEvent(({ type, detail }) => {
    const orderId = detail.notification?.data?.orderId;
    if (type === EventType.PRESS && typeof orderId === 'string') handler(orderId);
  });
}

export async function initialOrderId(): Promise<string | null> {
  try {
    const n = await notifee.getInitialNotification();
    const id = n?.notification?.data?.orderId;
    return typeof id === 'string' ? id : null;
  } catch {
    return null;
  }
}
