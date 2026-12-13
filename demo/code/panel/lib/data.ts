// Datele live ale panoului: încărcare inițială prin API + actualizări pe socket + reîncărcare la reconectare.
import { useCallback, useEffect, useState } from 'react';
import type { Locker, Order, OrgOverview, VendorLive } from '../shared/types';
import { get } from './api';
import { useOnReconnect, useRoom, useSocketEvent } from './socket';

export function useVendors() {
  const [vendors, setVendors] = useState<VendorLive[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    get<{ vendors: VendorLive[] }>('/vendors')
      .then((r) => {
        setVendors(r.vendors);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(reload, [reload]);
  useSocketEvent<VendorLive[]>('vendors', setVendors);
  useSocketEvent('reset', reload);
  useOnReconnect(reload);
  return { vendors, error, reload };
}

export function useStandOrders(vendorId: string) {
  const [orders, setOrders] = useState<Map<string, Order>>(new Map());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useRoom({ vendor: vendorId });

  const reload = useCallback(() => {
    get<Order[]>(`/vendors/${vendorId}/orders`)
      .then((list) => {
        setOrders(new Map(list.map((o) => [o.id, o])));
        setLoaded(true);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, [vendorId]);

  useEffect(() => {
    setLoaded(false);
    reload();
    const t = setInterval(reload, 30_000);
    return () => clearInterval(t);
  }, [reload]);

  const upsert = useCallback(
    (o: Order) => {
      if (o.vendorId !== vendorId) return;
      setOrders((prev) => {
        const next = new Map(prev);
        next.set(o.id, o);
        return next;
      });
    },
    [vendorId],
  );
  useSocketEvent<Order>('order', upsert);
  useSocketEvent('reset', reload);
  useOnReconnect(reload);
  return { orders: [...orders.values()], loaded, error, upsert, reload };
}

export function useOverview() {
  const [data, setData] = useState<OrgOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  useRoom({ org: true });
  const reload = useCallback(() => {
    get<OrgOverview>('/org/overview')
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    reload();
    const t = setInterval(reload, 4000);
    return () => clearInterval(t);
  }, [reload]);
  useSocketEvent<VendorLive[]>('vendors', (vendors) => setData((d) => (d ? { ...d, vendors } : d)));
  useSocketEvent<Locker>('locker', (l) => setData((d) => (d ? { ...d, lockers: d.lockers.map((x) => (x.id === l.id ? l : x)) } : d)));
  useSocketEvent('flags', reload);
  useSocketEvent('reset', reload);
  useOnReconnect(reload);
  return { data, error, reload, setData };
}
