// Legătura live cu serverul: socket, reîncărcare la reconectare și la revenirea în aplicație,
// tokenul APNs și trecerea pe modul offline dacă serverul nu răspunde.
import { AppState, Platform, Settings, type AppStateStatus } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import type { NotifyPayload, Order, VendorLive } from '../shared/types';
import { get, post } from './api';
import { enterMockMode } from './mock';
import { deliver, syncTen } from './notifications';
import { useFood } from './store';

let socket: Socket | null = null;
let appStateSub: { remove: () => void } | null = null;
let offlineTimer: ReturnType<typeof setTimeout> | null = null;

export function apnsToken(): string | null {
  if (Platform.OS !== 'ios') return null;
  const t: unknown = Settings.get('nibiruApnsToken');
  return typeof t === 'string' && t.length > 20 ? t : null;
}

export async function registerDevice(): Promise<void> {
  const { deviceId, lang } = useFood.getState();
  try {
    const r = await post<{ push: boolean }>(`/devices/${deviceId}/register`, { pushToken: apnsToken(), lang });
    useFood.setState({ pushEnabled: r.push });
  } catch {
    // fără server, fără push
  }
}

export async function refreshAll(): Promise<void> {
  const s = useFood.getState();
  if (s.forceMock) return;
  try {
    const [{ vendors }, orders] = await Promise.all([
      get<{ vendors: VendorLive[] }>('/vendors'),
      get<Order[]>(`/orders?device=${encodeURIComponent(s.deviceId)}`),
    ]);
    const local = Object.values(useFood.getState().orders).filter((o) => o.id.startsWith('mock-'));
    useFood.getState().setVendors(vendors);
    useFood.getState().replaceOrders([...orders, ...local]);
    useFood.setState({ mock: false });
    orders.forEach((o) => void syncTen(o));
    void registerDevice();
  } catch {
    if (useFood.getState().vendors.length === 0) enterMockMode();
  }
}

export function connectLive(): void {
  disconnectLive();
  const { serverUrl, deviceId, forceMock } = useFood.getState();
  if (forceMock) {
    enterMockMode();
    useFood.setState({ connection: 'offline' });
    return;
  }
  useFood.setState({ connection: 'connecting' });
  socket = io(serverUrl, {
    transports: ['websocket'],
    query: { device: deviceId },
    reconnectionDelay: 500,
    reconnectionDelayMax: 4000,
    timeout: 5000,
  });

  // Dacă în 5 secunde nu avem server și nici date salvate, trecem pe modul offline.
  offlineTimer = setTimeout(() => {
    if (useFood.getState().connection !== 'online' && useFood.getState().vendors.length === 0) enterMockMode();
  }, 5000);

  socket.on('connect', () => {
    useFood.setState({ connection: 'online' });
    socket?.emit('app:state', { state: AppState.currentState === 'active' ? 'active' : 'background' });
    void refreshAll();
  });
  socket.on('disconnect', () => useFood.setState({ connection: 'offline' }));
  socket.on('connect_error', () => useFood.setState({ connection: 'offline' }));
  socket.on('vendors', (list: VendorLive[]) => useFood.getState().setVendors(list));
  socket.on('order', (o: Order) => {
    useFood.getState().upsertOrder(o);
    void syncTen(o);
  });
  socket.on('notify', (p: NotifyPayload) => {
    const { pushEnabled } = useFood.getState();
    // Cu push activ și aplicația în fundal, notificarea vine prin APNs; nu o dublăm.
    if (pushEnabled && AppState.currentState !== 'active') return;
    deliver(p.kind, p.orderId, p.title, p.body);
  });
  socket.on('tick', (m: { now: number }) => useFood.setState({ serverOffset: m.now - Date.now() }));
  socket.on('reset', () => {
    useFood.getState().replaceOrders([]);
    useFood.setState({ notified: {} });
    void refreshAll();
  });

  appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    socket?.emit('app:state', { state: state === 'active' ? 'active' : 'background' });
    if (state === 'active') {
      if (!socket?.connected) socket?.connect();
      void refreshAll();
    }
  });
}

export function disconnectLive(): void {
  if (offlineTimer) clearTimeout(offlineTimer);
  offlineTimer = null;
  appStateSub?.remove();
  appStateSub = null;
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = null;
}
