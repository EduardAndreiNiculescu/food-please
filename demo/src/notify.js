// Notificările aplicației, afișate în browser ca banner iOS. Pe iPhone le afișează sistemul.
import { banner } from './dom.js';
export const AuthorizationStatus = { AUTHORIZED: 1 };
export const EventType = { PRESS: 1 };
export const TriggerType = { TIMESTAMP: 0 };
const handlers = new Set(), timers = new Map();
const show = (n) => banner(n.title, n.body, () => handlers.forEach((h) => h({ type: EventType.PRESS, detail: { notification: n } })));
export default {
  requestPermission: async () => ({ authorizationStatus: 1 }),
  displayNotification: async (n) => show(n),
  createTriggerNotification: async (n, t) => { clearTimeout(timers.get(n.id)); timers.set(n.id, setTimeout(() => show(n), Math.max(0, t.timestamp - Date.now()))); },
  cancelTriggerNotification: async (id) => { clearTimeout(timers.get(id)); timers.delete(id); },
  onForegroundEvent: (h) => { handlers.add(h); return () => handlers.delete(h); },
  onBackgroundEvent() {}, getInitialNotification: async () => null,
};
