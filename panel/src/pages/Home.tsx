import { Glyph, Icon } from '../components/Icons';
import { Shell } from '../components/Shell';
import { Chip, LEVEL_LABEL, LEVEL_TONE, LevelDot, Skeleton, VendorCover, VendorTile } from '../components/ui';
import { useVendors } from '../lib/data';
import { priceRange } from '../lib/format';
import { useLocalStorage } from '../lib/hooks';
import { Link } from '../lib/router';
import { CATEGORY_LABELS } from '../shared/types';

export function HomePage() {
  const { vendors, error } = useVendors();
  const [last] = useLocalStorage<string | null>('nibiru.lastStand', null);
  const lastVendor = vendors?.find((v) => v.id === last);

  return (
    <Shell>
      <section className="hero">
        <div>
          <p className="eyebrow">Panoul standurilor</p>
          <h1>
            Alege-ți <span className="pink">standul</span>.
          </h1>
          <p className="lead">Comenzile din aplicația Nibiru apar aici live, cu estimarea AI-ului și lockerul în care pleacă.</p>
        </div>
        {lastVendor ? (
          <Link to={`/stand/${lastVendor.id}`} className="continue">
            <VendorTile vendor={lastVendor} size={48} />
            <span>
              <small>Continuă ca</small>
              <b>{lastVendor.name}</b>
            </span>
            <Icon name="arrow" size={20} />
          </Link>
        ) : null}
      </section>

      {error ? <div className="banner banner-error">{error}</div> : null}

      <section className="vendor-grid" aria-label="Standuri">
        {vendors === null
          ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} h={268} />)
          : vendors.map((v) => (
              <Link key={v.id} to={`/stand/${v.id}`} className={`vendor-card ${v.available ? '' : 'is-off'}`}>
                <VendorCover vendor={v} />
                <span className="vendor-card-top">
                  {v.promoted ? <Chip tone="pink" icon="star">PROMOVAT</Chip> : <span className="rank">#{v.rank + 1} în aplicație</span>}
                </span>
                <span className="vendor-card-name">{v.name}</span>
                <span className="vendor-card-sub">
                  <Glyph category={v.category} size={14} /> {CATEGORY_LABELS[v.category].ro} · {priceRange(v.priceMin, v.priceMax)}
                </span>
                <span className="vendor-card-foot">
                  {v.available ? (
                    <>
                      <span className={`eta eta-${LEVEL_TONE[v.level]}`}>
                        <LevelDot level={v.level} /> ~{v.etaMin} min
                      </span>
                      <span className="muted">
                        {LEVEL_LABEL[v.level]} · {v.queue}/{v.maxActive} active
                      </span>
                    </>
                  ) : (
                    <span className={v.full ? 'eta eta-gold' : 'muted'}>{v.full ? `limită atinsă · ${v.queue}/${v.maxActive}` : v.isOpen ? 'în pauză' : 'închis'}</span>
                  )}
                </span>
              </Link>
            ))}
      </section>

      <section className="quick-links">
        <Link to="/demo" className="quick">
          <Icon name="stage" size={22} />
          <span>
            <b>Demo vizual</b>
            <small>De la scenă la ridicare, în două fluxuri</small>
          </span>
        </Link>
        <Link to="/organizator" className="quick">
          <Icon name="star" size={22} />
          <span>
            <b>Organizator</b>
            <small>Toate standurile, lockerele, PROMOVAT, demo</small>
          </span>
        </Link>
        <Link to="/health" className="quick">
          <Icon name="heart" size={22} />
          <span>
            <b>Sănătate</b>
            <small>Server, ESP32, push, LLM</small>
          </span>
        </Link>
      </section>
    </Shell>
  );
}
