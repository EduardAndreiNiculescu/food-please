import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icons';
import { OrderCard } from '../components/OrderCard';
import { Shell } from '../components/Shell';
import { Button, Chip, Empty, LEVEL_LABEL, LEVEL_TONE, LevelDot, Skeleton, Stepper, VendorTile, useAction } from '../components/ui';
import { post } from '../lib/api';
import { useStandOrders, useVendors } from '../lib/data';
import { hhmm, plural } from '../lib/format';
import { useLayout, useLocalStorage, useNow } from '../lib/hooks';
import { chime, unlockSound } from '../lib/sound';
import type { Order, OrderStatus, VendorLive } from '../shared/types';

type LaneKey = 'new' | 'accepted' | 'preparing' | 'ready' | 'locker';

const LANES: { key: LaneKey; title: string; short: string; statuses: OrderStatus[] }[] = [
  { key: 'new', title: 'Noi', short: 'Noi', statuses: ['placed'] },
  { key: 'accepted', title: 'Acceptate', short: 'Acc.', statuses: ['accepted'] },
  { key: 'preparing', title: 'În preparare', short: 'Prep.', statuses: ['preparing'] },
  { key: 'ready', title: 'Gata', short: 'Gata', statuses: ['ready'] },
  { key: 'locker', title: 'În locker', short: 'Locker', statuses: ['in_locker', 'expired'] },
];

const TABLET_GROUPS: { title: string; lanes: LaneKey[] }[] = [
  { title: 'Noi și acceptate', lanes: ['new', 'accepted'] },
  { title: 'În preparare', lanes: ['preparing'] },
  { title: 'Gata și în locker', lanes: ['ready', 'locker'] },
];

interface Proposal {
  delta: number;
  minutes: number;
  summary: string;
  source: 'llm' | 'rules';
  stationsBefore: number;
  stationsAfter: number;
}

export function StandPage({ vendorId }: { vendorId: string }) {
  const { vendors } = useVendors();
  const vendor = vendors?.find((v) => v.id === vendorId) ?? null;
  const { orders, loaded, upsert } = useStandOrders(vendorId);
  const now = useNow(1000);
  const layout = useLayout();
  const [sound, setSound] = useLocalStorage('nibiru.sound', false);
  const [, setLast] = useLocalStorage<string | null>('nibiru.lastStand', null);
  const [tab, setTab] = useState<LaneKey>('new');
  const [showDone, setShowDone] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => setLast(vendorId), [vendorId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Comenzile noi: sunet + evidențiere câteva secunde.
  useEffect(() => {
    if (!loaded) return;
    if (seen.current === null) {
      seen.current = new Set(orders.map((o) => o.id));
      return;
    }
    const incoming = orders.filter((o) => !seen.current!.has(o.id));
    incoming.forEach((o) => seen.current!.add(o.id));
    const newOnes = incoming.filter((o) => o.status === 'placed').map((o) => o.id);
    if (newOnes.length === 0) return;
    if (sound) chime();
    setFresh((f) => new Set([...f, ...newOnes]));
    const t = setTimeout(() => setFresh((f) => new Set([...f].filter((id) => !newOnes.includes(id)))), 6000);
    return () => clearTimeout(t);
  }, [orders, loaded, sound]);

  const byLane = useMemo(() => {
    const out = new Map<LaneKey, Order[]>(LANES.map((l) => [l.key, []]));
    for (const o of orders) {
      const lane = LANES.find((l) => l.statuses.includes(o.status));
      if (!lane) continue;
      if (o.status === 'expired' && o.closedAt) continue;
      out.get(lane.key)!.push(o);
    }
    for (const list of out.values()) list.sort((a, b) => a.createdAt - b.createdAt);
    return out;
  }, [orders]);

  const done = useMemo(
    () => orders.filter((o) => ['picked_up', 'rejected', 'cancelled'].includes(o.status) || (o.status === 'expired' && o.closedAt)).sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0)),
    [orders],
  );

  // Scurtături pe laptop: A = acceptă, S = începe, G = gata, L = pune în locker, apoi confirmă.
  useEffect(() => {
    if (layout !== 'desktop') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      const pick = (lane: LaneKey) => byLane.get(lane)?.[0];
      let req: Promise<Order> | null = null;
      if (k === 'a' && pick('new')) req = post<Order>(`/orders/${pick('new')!.id}/action`, { action: 'accept' });
      if (k === 's' && pick('accepted')) req = post<Order>(`/orders/${pick('accepted')!.id}/action`, { action: 'start' });
      if (k === 'g' && pick('preparing')) req = post<Order>(`/orders/${pick('preparing')!.id}/action`, { action: 'ready' });
      if (k === 'l') {
        // Prima apăsare pune comanda în locker, a doua confirmă că e încărcată.
        const r = pick('ready');
        if (r) req = r.loading ? post<Order>(`/orders/${r.id}/action`, { action: 'loaded' }) : post<Order>(`/orders/${r.id}/load`);
      }
      req?.then(upsert).catch(() => {});
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [layout, byLane, upsert]);

  const count = (lanes: LaneKey[]) => lanes.reduce((s, k) => s + (byLane.get(k)?.length ?? 0), 0);
  const renderList = (lanes: LaneKey[]) => {
    const list = lanes.flatMap((k) => byLane.get(k) ?? []);
    if (!loaded) return <Skeleton h={180} />;
    if (list.length === 0) return <Empty title="Nimic aici" icon="check" />;
    return list.map((o) => <OrderCard key={o.id} order={o} now={now} fresh={fresh.has(o.id)} onChange={upsert} />);
  };

  const expiredOpen = byLane.get('locker')?.filter((o) => o.status === 'expired').length ?? 0;

  return (
    <Shell
      back="/"
      title={vendor ? vendor.name : undefined}
      actions={
        <button
          type="button"
          className={`icon-btn ${sound ? 'on' : ''}`}
          title={sound ? 'Sunetul e pornit' : 'Pornește sunetul la comenzi noi'}
          onClick={() => {
            unlockSound();
            setSound(!sound);
          }}
        >
          <Icon name={sound ? 'sound' : 'mute'} size={18} />
        </button>
      }
    >
      {vendor ? <StandHeader vendor={vendor} now={now} /> : <Skeleton h={120} />}

      <div className="alerts">
        {vendor?.full ? (
          <div className="alert alert-gold">
            <Icon name="pause" size={18} />
            Limită atinsă: {vendor.queue} din {vendor.maxActive} comenzi active. Clienții văd alte standuri până se eliberează un loc.
          </div>
        ) : null}
        {vendor?.surge && vendor.surge.inMin <= 30 ? (
          <div className="alert alert-gold">
            <Icon name="stage" size={18} />
            {vendor.surge.inMin > 0
              ? `Valul de după ${vendor.surge.artist} (${vendor.surge.stage}) vine în ${vendor.surge.inMin} min. Pregătiți-vă.`
              : `Valul de după ${vendor.surge.artist} e acum.`}
          </div>
        ) : null}
        {expiredOpen > 0 ? (
          <div className="alert alert-red">
            <Icon name="warn" size={18} />
            {plural(expiredOpen, 'comandă a expirat', 'comenzi au expirat')} în locker. Scoate-le din locker.
          </div>
        ) : null}
      </div>

      {layout === 'phone' ? (
        <>
          <div className="lane-tabs" role="tablist">
            {LANES.map((l) => (
              <button key={l.key} type="button" role="tab" aria-selected={tab === l.key} className={`lane-tab ${tab === l.key ? 'active' : ''}`} onClick={() => setTab(l.key)}>
                {l.short}
                <span className="count">{byLane.get(l.key)?.length ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="lane-list">{renderList([tab])}</div>
        </>
      ) : (
        <div className={`board board-${layout}`}>
          {(layout === 'desktop' ? LANES.map((l) => ({ title: l.title, lanes: [l.key] })) : TABLET_GROUPS).map((g) => (
            <section key={g.title} className="lane">
              <header className="lane-head">
                <h2>{g.title}</h2>
                <span className="count">{count(g.lanes)}</span>
              </header>
              <div className="lane-list">{renderList(g.lanes)}</div>
            </section>
          ))}
        </div>
      )}

      <section className="done">
        <button type="button" className="done-toggle" onClick={() => setShowDone(!showDone)}>
          <Icon name={showDone ? 'minus' : 'plus'} size={16} />
          Ridicate și închise în ultimele 20 de minute ({done.length})
        </button>
        {showDone ? (
          <ul className="done-list">
            {done.map((o) => (
              <li key={o.id}>
                <b>{o.code}</b>{typeof o.lockerNo === 'number' ? ` · locker ${o.lockerNo}` : ''} · {o.lines.map((l) => `${l.qty}× ${l.name}`).join(', ')}
                <Chip tone={o.status === 'picked_up' ? 'green' : 'red'}>{statusRo(o.status)}</Chip>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {vendor ? <IncidentBox vendor={vendor} /> : null}

      {layout === 'desktop' ? <p className="kbd-hint">Scurtături: <kbd>A</kbd> acceptă · <kbd>S</kbd> începe · <kbd>G</kbd> gata · <kbd>L</kbd> pune în locker, apoi confirmă</p> : null}
    </Shell>
  );
}

function statusRo(s: OrderStatus): string {
  return { picked_up: 'ridicată', rejected: 'respinsă', cancelled: 'anulată', expired: 'scoasă' }[s as string] ?? s;
}

function StandHeader({ vendor: v, now }: { vendor: VendorLive; now: number }) {
  const { busy, run } = useAction();
  const paused = v.pausedUntil !== null && v.pausedUntil > now;
  return (
    <section className="stand-head">
      <div className="stand-id">
        <VendorTile vendor={v} size={56} />
        <div>
          <h1>{v.name}</h1>
          <div className="stand-chips">
            {v.promoted ? <Chip tone="pink" icon="star">PROMOVAT</Chip> : null}
            <Chip tone="neutral">#{v.rank + 1} în aplicație</Chip>
            {v.full ? <Chip tone="gold" icon="pause">LIMITĂ ATINSĂ</Chip> : null}
            {v.available ? (
              <span className={`eta eta-${LEVEL_TONE[v.level]}`}>
                <LevelDot level={v.level} /> comandă nouă: ~{v.etaMin} min · {LEVEL_LABEL[v.level]}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      <div className="stand-controls">
        <div className={`limit ${v.full ? 'is-full' : ''}`}>
          <span className="limit-now">
            <b>
              {v.queue}/{v.maxActive}
            </b>
            <small>comenzi active</small>
          </span>
          <span className="limit-bar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (v.queue / v.maxActive) * 100)}%` }} />
          </span>
        </div>
        <Stepper label="limită" value={v.maxActive} min={1} max={50} onChange={(maxActive) => void run('lim', () => post(`/vendors/${v.id}/limit`, { maxActive }))} />
        <Stepper label="posturi" value={v.stations} min={1} max={12} onChange={(stations) => void run('st', () => post(`/vendors/${v.id}/stations`, { stations }))} />
        {paused ? (
          <div className="pause-on">
            <Chip tone="gold" icon="pause">
              În pauză până la {hhmm(v.pausedUntil!)}
            </Chip>
            <Button size="sm" variant="primary" icon="play" busy={busy === 'resume'} onClick={() => void run('resume', () => post(`/vendors/${v.id}/pause`, { minutes: 0 }), 'Standul primește comenzi')}>
              Reia
            </Button>
          </div>
        ) : (
          <div className="pause-group" role="group" aria-label="Pauză">
            <span className="muted">Pauză</span>
            {[10, 20, 30].map((m) => (
              <Button key={m} size="sm" variant="ghost" busy={busy === `p${m}`} onClick={() => void run(`p${m}`, () => post(`/vendors/${v.id}/pause`, { minutes: m }), `Pauză ${m} min`)}>
                {m}′
              </Button>
            ))}
          </div>
        )}
        <Button
          size="sm"
          variant={v.isOpen ? 'subtle' : 'primary'}
          icon={v.isOpen ? 'x' : 'check'}
          busy={busy === 'open'}
          onClick={() => void run('open', () => post(`/vendors/${v.id}/open`, { isOpen: !v.isOpen }))}
        >
          {v.isOpen ? 'Închide standul' : 'Deschide standul'}
        </Button>
      </div>
    </section>
  );
}

function IncidentBox({ vendor }: { vendor: VendorLive }) {
  const [text, setText] = useState('');
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const { busy, run } = useAction();
  return (
    <section className="incident">
      <h2>
        <Icon name="chat" size={18} /> S-a întâmplat ceva?
      </h2>
      <p className="muted">Scrie liber, de exemplu „ne-a picat un grătar pentru 20 de minute”. AI-ul propune noua capacitate, tu confirmi.</p>
      <form
        className="incident-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim().length < 2) return;
          void run('parse', () => post<Proposal>(`/vendors/${vendor.id}/incident`, { text })).then((p) => p && setProposal(p));
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ce s-a schimbat la stand?" maxLength={300} />
        <Button variant="ghost" icon="spark" busy={busy === 'parse'} type="submit">
          Analizează
        </Button>
      </form>
      {proposal ? (
        <div className="proposal">
          <div>
            <b>{proposal.summary}</b>
            <span className="muted">
              Posturi {proposal.stationsBefore} → {proposal.stationsAfter}
              {proposal.minutes > 0 && proposal.delta < 0 ? ` pentru ${proposal.minutes} min` : ''} · {proposal.source === 'llm' ? 'AI' : 'reguli'}
            </span>
          </div>
          <div className="proposal-actions">
            <Button size="sm" variant="subtle" onClick={() => setProposal(null)}>
              Renunță
            </Button>
            <Button
              size="sm"
              variant="primary"
              icon="check"
              disabled={proposal.delta === 0}
              busy={busy === 'apply'}
              onClick={() =>
                void run('apply', () => post(`/vendors/${vendor.id}/incident/apply`, { delta: proposal.delta, minutes: proposal.minutes, summary: proposal.summary }), 'Capacitatea a fost actualizată').then(() => {
                  setProposal(null);
                  setText('');
                })
              }
            >
              Aplică
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
