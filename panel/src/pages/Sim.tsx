import { useEffect, useState } from 'react';
import { BarCompare, QueueChart, runColor } from '../components/Charts';
import { Icon } from '../components/Icons';
import { Shell } from '../components/Shell';
import { Button, Chip, Skeleton, useAction } from '../components/ui';
import { get, post } from '../lib/api';
import type { SimReport } from '../shared/types';

export function SimPage() {
  const [report, setReport] = useState<SimReport | null>(null);
  const [seed, setSeed] = useState(2026);
  const { busy, run } = useAction();

  const runBench = (s: number) => run('bench', () => post<SimReport>('/sim/benchmark', { seed: s })).then((r) => r && setReport(r));

  useEffect(() => {
    get<SimReport | null>('/sim/benchmark')
      .then((r) => (r ? setReport(r) : runBench(2026)))
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [base, , full] = report?.runs ?? [];
  const pct = (a: number, b: number) => (a === 0 ? 0 : Math.round(((b - a) / a) * 100));

  return (
    <Shell title="Simulare">
      <section className="hero hero-sim">
        <div>
          <p className="eyebrow">
            <Chip tone="gold" icon="warn">
              SIMULARE
            </Chip>
          </p>
          <h1>
            O seară de festival, <span className="pink">de trei ori</span>.
          </h1>
          <p className="lead">
            Aceleași sosiri, același program al scenelor, aceleași standuri. Se schimbă doar cum estimăm și cum ordonăm lista.
          </p>
        </div>
        <form
          className="sim-run"
          onSubmit={(e) => {
            e.preventDefault();
            void runBench(seed);
          }}
        >
          <label>
            <span className="muted">Seed</span>
            <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
          </label>
          <Button variant="primary" icon="play" busy={busy === 'bench'} type="submit">
            Rulează
          </Button>
        </form>
      </section>

      {!report ? (
        <Skeleton h={360} />
      ) : (
        <>
          <section className="headline-stats">
            <div className="big-stat">
              <span className="big-num">{pct(base.waitP95, full.waitP95)}%</span>
              <span>așteptarea P95 ({base.waitP95} → {full.waitP95} min)</span>
            </div>
            <div className="big-stat">
              <span className="big-num">{pct(base.maxQueue, full.maxQueue)}%</span>
              <span>cea mai lungă coadă ({base.maxQueue} → {full.maxQueue} comenzi)</span>
            </div>
            <div className="big-stat">
              <span className="big-num">±{full.meanAbsErr}′</span>
              <span>eroarea medie a estimării (față de ±{base.meanAbsErr}′ fără AI)</span>
            </div>
          </section>

          <section className="run-cards">
            {report.runs.map((r) => (
              <article key={r.key} className="run-card" style={{ borderTopColor: runColor(r.key) }}>
                <h3>{r.label}</h3>
                <dl>
                  <dt>Comenzi</dt>
                  <dd>{r.orders}</dd>
                  <dt>Renunțări</dt>
                  <dd>{r.lost}</dd>
                  <dt>Eroare medie</dt>
                  <dd>{r.meanAbsErr} min</dd>
                  <dt>Eroare P90</dt>
                  <dd>{r.p90AbsErr} min</dd>
                  <dt>Notif. 10 min în ±3</dt>
                  <dd>{r.tenHitPct}%</dd>
                  <dt>Așteptare P50 / P95</dt>
                  <dd>
                    {r.waitP50} / {r.waitP95} min
                  </dd>
                  <dt>Coada maximă</dt>
                  <dd>{r.maxQueue}</dd>
                </dl>
              </article>
            ))}
          </section>

          <section className="charts">
            <div className="card">
              <header className="card-head">
                <h2>Așteptarea P95</h2>
              </header>
              <BarCompare runs={report.runs} metric={(r) => r.waitP95} unit=" min" />
            </div>
            <div className="card">
              <header className="card-head">
                <h2>Eroarea estimării</h2>
              </header>
              <BarCompare runs={report.runs} metric={(r) => r.meanAbsErr} unit=" min" />
            </div>
            <div className="card">
              <header className="card-head">
                <h2>Renunțări</h2>
              </header>
              <BarCompare runs={report.runs} metric={(r) => r.lost} unit="" />
            </div>
            <div className="card card-wide">
              <header className="card-head">
                <h2>Cea mai lungă coadă, în timp</h2>
                <span className="legend">
                  {report.runs.map((r) => (
                    <span key={r.key}>
                      <i style={{ background: runColor(r.key) }} /> {r.label}
                    </span>
                  ))}
                </span>
              </header>
              <QueueChart runs={report.runs} />
            </div>
          </section>

          <section className="card assumptions">
            <h2>
              <Icon name="spark" size={18} /> Ce simulăm
            </h2>
            <ul>
              <li>{report.durationMin} de minute de festival, 8 standuri cu posturi și viteze reale ascunse (unele mai lente decât declară), plus un post care pică 30 de minute.</li>
              <li>Valuri de 4× comenzi timp de ~12 minute după fiecare headliner, 2× după celelalte seturi.</li>
              <li>Oamenii aleg mai des standurile de sus din listă; la peste 25 de minute, mulți renunță.</li>
              <li>„Fără AI” = timpii declarați de stand și coada împărțită la posturi. „Cu AI” = coada simulată, învățare din fiecare comandă și interval calibrat.</li>
            </ul>
          </section>
        </>
      )}
    </Shell>
  );
}
