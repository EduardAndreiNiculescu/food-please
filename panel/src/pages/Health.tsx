import { useEffect, useState } from 'react';
import { Icon, type IconName } from '../components/Icons';
import { Shell } from '../components/Shell';
import { Skeleton } from '../components/ui';
import { get } from '../lib/api';
import type { Health, HealthPart } from '../shared/types';

const PARTS: { key: keyof Omit<Health, 'now' | 'uptimeS'>; label: string; icon: IconName; critical: boolean }[] = [
  { key: 'server', label: 'Server', icon: 'bolt', critical: true },
  { key: 'db', label: 'Baza de date', icon: 'grid', critical: true },
  { key: 'sockets', label: 'Conexiuni live', icon: 'wifi', critical: true },
  { key: 'locker', label: 'Lockerul fizic (ESP32)', icon: 'lock', critical: false },
  { key: 'push', label: 'Push APNs', icon: 'chat', critical: false },
  { key: 'llm', label: 'LLM', icon: 'spark', critical: false },
  { key: 'internet', label: 'Internet', icon: 'external', critical: false },
];

export function HealthPage() {
  const [h, setH] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = () =>
      get<Health>('/health')
        .then((x) => {
          setH(x);
          setError(null);
        })
        .catch((e: Error) => setError(e.message));
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);

  const criticalDown = h ? PARTS.filter((p) => p.critical && !(h[p.key] as HealthPart).ok).length : 0;

  return (
    <Shell title="Sănătate">
      <section className={`health-banner ${error ? 'bad' : criticalDown === 0 ? 'good' : 'warn'}`}>
        <Icon name={error ? 'warn' : criticalDown === 0 ? 'check' : 'warn'} size={28} />
        <div>
          <b>{error ? 'Serverul nu răspunde' : criticalDown === 0 ? (h && !h.locker.ok ? 'Serverul merge. Lockerul fizic nu e conectat.' : 'Totul e gata de demo') : `${criticalDown} ${criticalDown === 1 ? 'piesă cere' : 'piese cer'} atenție`}</b>
          <span>{error ?? 'Se actualizează la fiecare 3 secunde.'}</span>
        </div>
      </section>
      {!h ? (
        <Skeleton h={300} />
      ) : (
        <ul className="health-list">
          {PARTS.map((p) => {
            const part = h[p.key] as HealthPart;
            const lost = p.key === 'locker' && h.locker.lastSeenAgoS !== null && !part.ok;
            const optionalOff = !p.critical && !part.ok && !lost;
            return (
              <li key={p.key} className={part.ok ? 'ok' : optionalOff ? 'optional' : 'bad'}>
                <span className="health-icon">
                  <Icon name={p.icon} size={20} />
                </span>
                <span className="health-main">
                  <b>{p.label}</b>
                  <span>{part.detail}</span>
                </span>
                <span className="health-state">{part.ok ? 'OK' : optionalOff ? (p.key === 'locker' ? 'neconectat' : 'opțional') : 'PROBLEMĂ'}</span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="muted center">De pe iPhone: deschide aceeași adresă în Safari ca să verifici că telefonul vede serverul.</p>
    </Shell>
  );
}
