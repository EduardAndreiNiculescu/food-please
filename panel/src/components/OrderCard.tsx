import { memo, useState } from 'react';
import { post } from '../lib/api';
import { countdown, formatLei, minutes, timeAgo } from '../lib/format';
import { loadLevel, type Order } from '../shared/types';
import { Icon } from './Icons';
import { Button, Chip, LEVEL_TONE, useAction } from './ui';

type Props = { order: Order; now: number; fresh: boolean; onChange: (o: Order) => void };

/** Numărul ușii, același pe care îl vede clientul în aplicație. */
function door(o: Order): string {
  return typeof o.lockerNo === 'number' ? String(o.lockerNo) : o.lockerId ?? '';
}

function nextAction(o: Order): { label: string; run: () => Promise<Order>; icon: 'check' | 'play' | 'bolt' | 'door' | 'lock' } | null {
  switch (o.status) {
    case 'placed':
      return { label: 'Acceptă', icon: 'check', run: () => post<Order>(`/orders/${o.id}/action`, { action: 'accept' }) };
    case 'accepted':
      return { label: 'Începe', icon: 'play', run: () => post<Order>(`/orders/${o.id}/action`, { action: 'start' }) };
    case 'preparing':
      return { label: 'Gata', icon: 'bolt', run: () => post<Order>(`/orders/${o.id}/action`, { action: 'ready' }) };
    case 'ready':
      return o.loading
        ? { label: 'Am încărcat', icon: 'lock', run: () => post<Order>(`/orders/${o.id}/action`, { action: 'loaded' }) }
        : { label: `Pune în locker${door(o) ? ` ${door(o)}` : ''}`, icon: 'door', run: () => post<Order>(`/orders/${o.id}/load`) };
    case 'expired':
      return o.closedAt ? null : { label: 'Scoate din locker', icon: 'door', run: () => post<Order>(`/orders/${o.id}/retrieve`) };
    default:
      return null;
  }
}

export const OrderCard = memo(function OrderCard({ order: o, now, fresh, onChange }: Props) {
  const { busy, run } = useAction();
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [explain, setExplain] = useState<string | null>(null);
  const action = nextAction(o);
  const kitchen = o.status === 'placed' || o.status === 'accepted' || o.status === 'preparing' || o.status === 'ready';
  const remaining = o.etaAt !== null ? (o.etaAt - now) / 60_000 : null;
  const level = remaining !== null ? loadLevel(remaining) : 'free';

  const act = async (key: string, fn: () => Promise<Order>) => {
    const out = await run(key, fn);
    if (out) onChange(out);
  };

  return (
    <article className={`order ${fresh ? 'is-fresh' : ''} ${o.flagged ? 'is-flagged' : ''} status-${o.status}`} aria-label={`Comanda ${o.code}`}>
      <header className="order-head">
        <span className="order-code">{o.code}</span>
        {o.isSim ? <Chip tone="purple">SIM</Chip> : null}
        {o.flagged ? <Chip tone="red" icon="flag">{o.flagReason ?? 'flag'}</Chip> : null}
        <span className="order-age">{timeAgo(o.createdAt, now)}</span>
      </header>
      <ul className="order-lines">
        {o.lines.map((l) => (
          <li key={l.itemId}>
            <b>{l.qty}×</b> {l.name}
          </li>
        ))}
      </ul>

      <div className="order-meta">
        {kitchen && remaining !== null ? (
          <Chip tone={LEVEL_TONE[level]} icon="clock" title={o.etaReason ?? undefined}>
            {minutes(remaining)}
            {o.etaMaxMin !== null && o.etaMin !== null && Math.round(remaining + (o.etaMaxMin - o.etaMin)) > Math.max(1, Math.round(remaining)) ? (
              <em> · {Math.max(1, Math.round(remaining))}–{Math.round(remaining + (o.etaMaxMin - o.etaMin))}</em>
            ) : null}
          </Chip>
        ) : null}
        {o.status === 'in_locker' && o.expiresAt ? (
          <Chip tone="pink" icon="lock">
            Locker {door(o)} · expiră în {countdown(o.expiresAt - now)}
          </Chip>
        ) : null}
        {o.status === 'ready' && o.loading ? (
          <Chip tone="pink" icon="lock">
            Locker {door(o)}
          </Chip>
        ) : null}
        {o.status === 'expired' ? <Chip tone="red" icon="warn">a expirat în lockerul {door(o)}</Chip> : null}
        <span className="order-total">{formatLei(o.total)}</span>
      </div>

      {kitchen && o.etaReason ? (
        <button type="button" className="order-reason" onClick={() => void run('explain', () => post<{ text: string }>(`/orders/${o.id}/explain`).then((r) => setExplain(r.text)))}>
          <Icon name="spark" size={14} />
          <span>{explain ?? o.etaReason}</span>
        </button>
      ) : null}

      {action ? (
        <Button variant="primary" size="lg" icon={action.icon} busy={busy === 'main'} onClick={() => void act('main', action.run)} className="order-main">
          {action.label}
        </Button>
      ) : null}

      <footer className="order-tools">
        {o.status === 'placed' || o.status === 'accepted' ? (
          <Button size="sm" variant="subtle" icon="x" busy={busy === 'reject'} onClick={() => void act('reject', () => post<Order>(`/orders/${o.id}/action`, { action: 'reject' }))}>
            Respinge
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="subtle"
          icon="flag"
          busy={busy === 'flag'}
          onClick={() => void act('flag', () => post<Order>(`/orders/${o.id}/flag`, { flagged: !o.flagged, reason: o.flagged ? null : 'de verificat' }))}
        >
          {o.flagged ? 'Scoate semnalarea' : 'Semnalează'}
        </Button>
        {!o.isSim ? (
          confirmBlock ? (
            <Button
              size="sm"
              variant="danger"
              icon="ban"
              busy={busy === 'block'}
              onClick={() => void run('block', () => post(`/devices/${o.deviceId}/block`, { vendorId: o.vendorId, blocked: true }), 'Telefon blocat la standul ăsta').then(() => setConfirmBlock(false))}
            >
              Confirmă blocarea
            </Button>
          ) : (
            <Button size="sm" variant="subtle" icon="ban" onClick={() => setConfirmBlock(true)}>
              Blochează
            </Button>
          )
        ) : null}
      </footer>
    </article>
  );
});
