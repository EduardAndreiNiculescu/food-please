import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';
import { Button, Chip } from './ui';

const DURATION = 27;
const STEPS = [
  { at: 0, label: 'Concertul se termină', detail: 'Publicul pleacă de la scenă spre zona de mâncare.' },
  { at: 4, label: 'Comandă în drum', detail: 'Câțiva participanți aleg pe telefon înainte să ajungă la stand.' },
  { at: 8, label: 'Pregătirea începe', detail: 'Comanda ajunge la vendor; timpul de mers poate fi folosit pentru preparare.' },
  { at: 13, label: 'Capacitate atinsă', detail: 'Standul A nu mai primește comenzi noi și coboară în listă. Un alt participant alege standul B.' },
  { at: 19, label: 'Ridicare la sosire', detail: 'Prima comandă rămâne la A. Participantul ajunge când este gata și o ridică.' },
  { at: 24, label: 'Diferența', detail: 'În fluxul obișnuit, prepararea începe abia după comanda făcută la stand.' },
] as const;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function FlowStory() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const lastFrame = useRef(0);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      setReduced(media.matches);
      if (media.matches) setPlaying(false);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!playing || reduced) return;
    lastFrame.current = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min((now - lastFrame.current) / 1000, 0.2);
      lastFrame.current = now;
      setElapsed((before) => {
        const next = Math.min(DURATION, before + delta);
        if (next === DURATION) setPlaying(false);
        return next;
      });
    }, 50);
    return () => window.clearInterval(timer);
  }, [playing, reduced]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const step = STEPS.reduce((index, item, current) => (elapsed >= item.at ? current : index), 0);
  const baselineWalk = clamp(elapsed / 13);
  const foodWalk = clamp(elapsed / 19);
  const prep = clamp((elapsed - 8) / 11);
  const ordered = elapsed >= 4;
  const preparing = elapsed >= 8;
  const full = elapsed >= 13;
  const pickup = elapsed >= 19;
  const baselineOrdered = elapsed >= 13;

  const replay = () => {
    setElapsed(0);
    setPlaying(!reduced);
  };

  return (
    <section className="flow-story" aria-labelledby="flow-title">
      <div className="flow-head">
        <div>
          <p className="eyebrow">Povestea unei comenzi · scenariu ilustrativ</p>
          <h1 id="flow-title">Drumul spre food court devine <span className="pink">timp de preparare.</span></h1>
          <p className="flow-intro">Același final de concert, două feluri de a comanda. Urmărește ce se întâmplă înainte de sosirea la stand.</p>
        </div>
        <div className="flow-actions">
          <Button type="button" icon={playing ? 'pause' : 'play'} onClick={() => {
            if (elapsed === DURATION) setElapsed(0);
            setPlaying((was) => !was);
          }} disabled={reduced} aria-label={playing ? 'Pauză animație' : 'Continuă animația'}>
            {playing ? 'Pauză' : 'Continuă'}
          </Button>
          <Button type="button" icon="refresh" onClick={replay}>Reia</Button>
        </div>
      </div>

      <div className="flow-step" aria-live="polite" aria-atomic="true">
        <span className="flow-step-number">{String(step + 1).padStart(2, '0')}</span>
        <div><strong>{STEPS[step].label}</strong><p>{STEPS[step].detail}</p></div>
      </div>

      <div className="flow-compare">
        <article className="flow-lane flow-lane-usual">
          <div className="flow-lane-head"><span>Flux obișnuit</span><Chip tone="neutral">Comandă la stand</Chip></div>
          <div className="flow-route" aria-label="Participantul merge de la scenă la stand">
            <div className="flow-endpoint"><Icon name="stage" size={27} /><small>SCENĂ</small></div>
            <div className="flow-track"><span className="flow-crowd" aria-hidden="true">{[0, 1, 2, 3].map((n) => <i key={n} style={{ left: `${4 + clamp((elapsed - n * 0.6) / 13) * 79}%` }} />)}</span><span className="flow-person" style={{ left: `${5 + baselineWalk * 83}%` }} aria-hidden="true">●</span></div>
            <div className="flow-endpoint"><Icon name="grid" size={27} /><small>STAND</small></div>
          </div>
          <div className="flow-status-row"><span className="flow-status-icon"><Icon name={baselineOrdered ? 'clock' : 'arrow'} size={18} /></span><span>{!baselineOrdered ? 'Mai întâi merge până la stand' : elapsed < 19 ? 'Abia acum comandă și așteaptă' : 'Prepararea a început după sosire'}</span></div>
          <div className="flow-work"><span>Preparare</span><span className="flow-work-track"><i style={{ width: `${clamp((elapsed - 13) / 14) * 100}%` }} /></span><b>{baselineOrdered ? 'după sosire' : 'încă nu începe'}</b></div>
        </article>

        <article className="flow-lane flow-lane-food">
          <div className="flow-lane-head"><span>Cu Food Please</span><Chip tone="pink">Comandă din mers</Chip></div>
          <div className="flow-route" aria-label="Participantul comandă pe drum și ajunge la stand">
            <div className="flow-endpoint"><Icon name="stage" size={27} /><small>SCENĂ</small></div>
            <div className="flow-track"><span className="flow-crowd" aria-hidden="true">{[0, 1, 2, 3].map((n) => <i key={n} style={{ left: `${4 + clamp((elapsed - n * 0.6) / 19) * 79}%` }} />)}</span><span className="flow-person" style={{ left: `${5 + foodWalk * 83}%` }} aria-hidden="true">●</span>{ordered && !pickup ? <span className="flow-phone" style={{ left: `${5 + foodWalk * 83}%` }}><Icon name="phone" size={16} /></span> : null}</div>
            <div className="flow-endpoint"><Icon name="grid" size={27} /><small>STAND</small></div>
          </div>
          <div className="flow-status-row"><span className="flow-status-icon"><Icon name={pickup ? 'check' : preparing ? 'spark' : ordered ? 'phone' : 'arrow'} size={18} /></span><span>{pickup ? 'Comanda este gata: ridicare la stand' : preparing ? 'Vendorul pregătește cât participantul merge' : ordered ? 'Comanda este plasată pe telefon' : 'Pleacă de la scenă'}</span></div>
          <div className="flow-work"><span>Preparare</span><span className="flow-work-track"><i style={{ width: `${prep * 100}%` }} /></span><b>{pickup ? 'gata la sosire' : preparing ? 'în curs' : 'în așteptare'}</b></div>
        </article>
      </div>

      <div className={`flow-capacity ${full ? 'is-full' : ''}`}>
        <div className="flow-capacity-copy"><Icon name="ban" size={18} /><span><b>Capacitatea declarată contează.</b> {full ? 'Standul A rămâne cu prima comandă în pregătire; nu acceptă o comandă nouă.' : 'Standurile primesc comenzi în limita capacității declarate.'}</span></div>
        <div className="flow-vendors" aria-label="Ordinea vendorilor pentru o comandă nouă">
          <span className="flow-vendor flow-vendor-a" style={{ order: full ? 2 : 1 }}><b>Stand A</b><small>{full ? 'indisponibil · coboară' : 'disponibil'}</small></span>
          <span className="flow-vendor flow-vendor-b" style={{ order: full ? 1 : 2 }}><b>Stand B</b><small>{full ? 'ales pentru comanda nouă' : 'disponibil'}</small></span>
        </div>
      </div>

      <div className="flow-footer">
        <div className="flow-timeline" role="group" aria-label="Pașii scenariului">
          {STEPS.map((item, index) => <button key={item.at} type="button" className={index === step ? 'active' : ''} onClick={() => { setPlaying(false); setElapsed(item.at); }} aria-label={`${index + 1}. ${item.label}`} aria-current={index === step ? 'step' : undefined} title={item.label}><span>{index + 1}</span><small>{item.label}</small></button>)}
        </div>
        <p>{reduced ? 'Mișcare redusă: selectează pașii pentru a parcurge scena.' : 'Scenariu ilustrativ · fără date de impact.'} Mai multe comenzi finalizate sunt posibile doar dacă există capacitate nefolosită sau preluarea comenzilor era blocajul.</p>
      </div>
    </section>
  );
}
