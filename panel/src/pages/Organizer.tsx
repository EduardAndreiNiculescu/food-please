import { useState } from 'react';
import { Icon } from '../components/Icons';
import { Shell } from '../components/Shell';
import { Button, Chip, LEVEL_LABEL, LEVEL_TONE, LevelDot, Skeleton, Stat, Toggle, VendorTile, useAction } from '../components/ui';
import { post } from '../lib/api';
import { useOverview } from '../lib/data';
import { hhmm } from '../lib/format';
import { useNow } from '../lib/hooks';
import { Link } from '../lib/router';
import type { Flags, Locker, LockerState } from '../shared/types';

const LOCKER_LABEL: Record<LockerState, string> = {
  free: 'liber',
  reserved: 'rezervat',
  loading: 'se încarcă',
  occupied: 'ocupat',
  expired: 'expirat',
};

const FLAG_LABELS: { key: keyof Flags; label: string; hint: string }[] = [
  { key: 'dynamicRanking', label: 'Listă dinamică', hint: 'standurile cu așteptare mică urcă singure' },
  { key: 'alternatives', label: 'Alternative la coș', hint: 'propune un stand mai rapid când e aglomerat' },
  { key: 'llm', label: 'LLM pentru extra', hint: 'explicații și incidente scrise liber' },
  { key: 'push', label: 'Push APNs', hint: 'notificări cu telefonul blocat' },
];

export function OrganizerPage() {
  const { data, reload } = useOverview();
  const now = useNow(1000);
  const { busy, run } = useAction();
  const [rate, setRate] = useState(12);

  if (!data) {
    return (
      <Shell title="Organizator">
        <Skeleton h={120} />
        <Skeleton h={420} />
      </Shell>
    );
  }

  const { stats } = data;
  const nextSet = data.sets.filter((s) => s.endsAt > now).sort((a, b) => a.endsAt - b.endsAt)[0];

  return (
    <Shell
      title="Organizator"
      actions={
        data.clockOffsetMin !== 0 ? (
          <Chip tone="gold" icon="clock">
            ceas demo +{Math.round(data.clockOffsetMin)} min
          </Chip>
        ) : null
      }
    >
      <section className="kpis">
        <Stat label="Comenzi active" value={stats.activeOrders} hint={`${stats.inLocker} în locker`} />
        <Stat label="Așteptare medie" value={stats.avgWaitMin !== null ? `${String(stats.avgWaitMin).replace('.', ',')} min` : '–'} hint="ultima oră" />
        <Stat label="Abaterea estimării" value={stats.etaErrMean !== null ? `±${String(stats.etaErrMean).replace('.', ',')} min` : '–'} hint={stats.etaErrP90 !== null ? `9 din 10 sub ${String(stats.etaErrP90).replace('.', ',')} min` : 'apare după 5 comenzi terminate'} tone="pink" />
        <Stat label="Ridicate" value={stats.completedToday} hint="de la ultimul reset" />
      </section>

      <div className="org-grid">
        <section className="card">
          <header className="card-head">
            <h2>Ordinea din aplicație</h2>
            <span className="muted">{data.flags.dynamicRanking ? 'live, după așteptare' : 'listă fixă'}</span>
          </header>
          <ol className="ranking">
            {data.vendors.map((v) => (
              <li key={v.id} className={v.available ? '' : 'is-off'}>
                <span className="ranking-pos">{v.rank + 1}</span>
                <VendorTile vendor={v} size={40} />
                <span className="ranking-main">
                  <span className="ranking-name">
                    <Link to={`/stand/${v.id}`}>{v.name}</Link>
                    {v.promoted ? <Chip tone="pink" icon="star">PROMOVAT</Chip> : null}
                  </span>
                  <span className="ranking-reason">{v.reason}</span>
                  <span className="queue-bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, (v.queue / v.maxActive) * 100)}%` }} className={`queue-fill fill-${v.full ? 'gold' : LEVEL_TONE[v.level]}`} />
                  </span>
                </span>
                {v.available ? (
                  <span className={`eta eta-${LEVEL_TONE[v.level]}`}>
                    <LevelDot level={v.level} /> ~{v.etaMin} min
                    <small>{LEVEL_LABEL[v.level]}</small>
                  </span>
                ) : (
                  <span className={v.full ? 'eta eta-gold' : 'eta muted'}>{v.full ? `${v.queue}/${v.maxActive} limită` : v.isOpen ? 'în pauză' : 'închis'}</span>
                )}
                <Button
                  size="sm"
                  variant={v.promoted ? 'subtle' : 'ghost'}
                  icon="star"
                  busy={busy === `promo-${v.id}`}
                  onClick={() => void run(`promo-${v.id}`, () => post(`/vendors/${v.id}/promote`, { promoted: !v.promoted }), v.promoted ? 'Promovarea a fost scoasă' : `${v.name} e acum PROMOVAT`)}
                >
                  {v.promoted ? 'Scoate' : 'Promovează'}
                </Button>
              </li>
            ))}
          </ol>
        </section>

        <div className="org-side">
          <section className="card">
            <header className="card-head">
              <h2>Lockere</h2>
              <span className="muted">{data.lockers.filter((l) => l.state === 'free').length} libere din {data.lockers.length}</span>
            </header>
            <div className="lockers">
              {data.lockers.map((l) => (
                <LockerTile key={l.id} locker={l} now={now} />
              ))}
            </div>
          </section>

          <section className="card">
            <header className="card-head">
              <h2>Demo</h2>
            </header>
            <div className="demo-actions">
              <Button variant="ghost" icon="refresh" busy={busy === 'reset'} onClick={() => void run('reset', () => post('/demo/reset'), 'Demo resetat').then(reload)}>
                Reset demo
              </Button>
              <Button variant="primary" icon="clock" busy={busy === 'jump'} onClick={() => void run('jump', () => post('/demo/clock-jump', { minutes: 5 }), 'Ceasul a sărit 5 minute').then(reload)}>
                Sari +5 min
              </Button>
            </div>
            <div className="live-sim">
              <Toggle
                on={data.sim.running}
                label={data.sim.running ? `Val live: ${data.sim.ratePerMin} comenzi/min` : 'Val live de comenzi simulate'}
                onChange={(running) => void run('sim', () => post('/sim/live', { running, ratePerMin: rate })).then(reload)}
              />
              <input type="range" min={2} max={60} value={rate} onChange={(e) => setRate(Number(e.target.value))} onMouseUp={() => data.sim.running && void post('/sim/live', { running: true, ratePerMin: rate })} aria-label="Comenzi pe minut" />
              <span className="muted">
                {rate}/min · {data.sim.activeSim} comenzi simulate active · {data.sim.created} create
              </span>
            </div>
          </section>

          <section className="card">
            <header className="card-head">
              <h2>Comutatoare</h2>
            </header>
            <div className="flags">
              {FLAG_LABELS.map((f) => (
                <div key={f.key} className="flag-row">
                  <Toggle on={data.flags[f.key]} label={f.label} onChange={(value) => void run(f.key, () => post('/flags', { key: f.key, value })).then(reload)} />
                  <span className="muted">{f.hint}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <header className="card-head">
              <h2>Scene</h2>
              {nextSet ? <span className="muted">următorul final: {nextSet.artist}</span> : null}
            </header>
            <ul className="sets">
              {data.sets.map((s) => {
                const live = s.startsAt <= now && s.endsAt > now;
                const wave = now >= s.endsAt && now - s.endsAt < 12 * 60_000;
                return (
                  <li key={s.id} className={live ? 'is-live' : now > s.endsAt ? 'is-past' : ''}>
                    <span className="set-time">
                      {hhmm(s.startsAt)}–{hhmm(s.endsAt)}
                    </span>
                    <span className="set-name">
                      <b>{s.artist}</b> · {s.stage}
                      {s.headliner ? <Chip tone="gold">headliner</Chip> : null}
                    </span>
                    <span className="set-state">{live ? `se termină în ${Math.max(1, Math.ceil((s.endsAt - now) / 60_000))} min` : wave ? 'val acum' : ''}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </Shell>
  );
}

function LockerTile({ locker: l, now }: { locker: Locker; now: number }) {
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  return (
    <div className={`locker locker-${l.state} ${l.physical ? 'is-physical' : ''}`}>
      <button type="button" className="locker-face" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="locker-id">{l.id}</span>
        <span className="locker-state">{l.orderCode ?? LOCKER_LABEL[l.state]}</span>
        {l.physical ? (
          <span className={`locker-phys ${l.online ? 'on' : l.lastSeenAt === null ? '' : 'off'}`} title={l.online ? 'ESP32 conectat' : l.lastSeenAt === null ? 'ESP32 nu e conectat' : 'ESP32 a pierdut legătura'}>
            <Icon name="wifi" size={12} /> {l.online ? 'fizic' : l.lastSeenAt === null ? 'neconectat' : 'offline'}
          </span>
        ) : null}
        {l.lastCommand && !l.lastCommand.acked && now - l.lastCommand.at < 10_000 ? <span className="locker-pending">se trimite…</span> : null}
      </button>
      {open ? (
        <div className="locker-actions">
          <Button size="sm" variant="ghost" icon="unlock" disabled={l.physical && !l.online} busy={busy === 'f'} onClick={() => void run('f', () => post(`/lockers/${l.id}/open`, { door: 'front' }), `Comandă trimisă la ${l.id}`)}>
            Ridicare
          </Button>
          <Button size="sm" variant="ghost" icon="door" disabled={l.physical && !l.online} busy={busy === 'b'} onClick={() => void run('b', () => post(`/lockers/${l.id}/open`, { door: 'back' }), `Comandă trimisă la ${l.id}`)}>
            Încărcare
          </Button>
        </div>
      ) : null}
    </div>
  );
}
