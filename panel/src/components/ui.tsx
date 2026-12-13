import { createContext, useCallback, useContext, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { vendorPhoto } from '../shared/photos';
import type { LoadLevel, VendorLive } from '../shared/types';
import { Glyph, Icon, type IconName } from './Icons';

type Tone = 'pink' | 'gold' | 'green' | 'red' | 'neutral' | 'purple';

export function Button({
  variant = 'ghost',
  size = 'md',
  icon,
  busy,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'subtle'; size?: 'sm' | 'md' | 'lg'; icon?: IconName; busy?: boolean }) {
  return (
    <button className={`btn btn-${variant} btn-${size} ${busy ? 'is-busy' : ''} ${className}`} {...rest} disabled={busy || rest.disabled}>
      {icon ? <Icon name={icon} size={size === 'lg' ? 20 : 16} /> : null}
      {children ? <span>{children}</span> : null}
    </button>
  );
}

export function Chip({ tone = 'neutral', icon, children, title }: { tone?: Tone; icon?: IconName; children: ReactNode; title?: string }) {
  return (
    <span className={`chip chip-${tone}`} title={title}>
      {icon ? <Icon name={icon} size={13} stroke={2.4} /> : null}
      {children}
    </span>
  );
}

export const LEVEL_TONE: Record<LoadLevel, Tone> = { free: 'green', moderate: 'gold', busy: 'red' };
export const LEVEL_LABEL: Record<LoadLevel, string> = { free: 'liber', moderate: 'moderat', busy: 'aglomerat' };

export function LevelDot({ level }: { level: LoadLevel }) {
  return <span className={`dot dot-${LEVEL_TONE[level]}`} aria-hidden="true" />;
}

/** Poza standului (sau iconița categoriei, dacă poza nu se încarcă). */
export function VendorTile({ vendor, size = 44 }: { vendor: Pick<VendorLive, 'id' | 'category' | 'color'>; size?: number }) {
  const src = vendorPhoto(vendor.id, 'thumb');
  return (
    <span className="vendor-tile" style={{ width: size, height: size, color: vendor.color, background: `${vendor.color}1f`, borderColor: `${vendor.color}55` }}>
      <Glyph category={vendor.category} size={Math.round(size * 0.55)} />
      {src ? <img src={src} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = 'none')} /> : null}
    </span>
  );
}

/** Coperta standului pe cardurile din panou. */
export function VendorCover({ vendor }: { vendor: Pick<VendorLive, 'id' | 'color'> }) {
  const src = vendorPhoto(vendor.id, 'card');
  return (
    <span className="vendor-cover" style={{ background: `${vendor.color}26` }}>
      {src ? <img src={src} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = 'none')} /> : null}
    </span>
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)} disabled={disabled}>
      <span className="toggle-track">
        <span className="toggle-thumb" />
      </span>
      <span className="toggle-label">{label}</span>
    </button>
  );
}

export function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="stepper" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label} minus`}>
        <Icon name="minus" size={16} />
      </button>
      <span className="stepper-value">
        <b>{value}</b>
        <small>{label}</small>
      </span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label} plus`}>
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {hint ? <span className="stat-hint">{hint}</span> : null}
    </div>
  );
}

export function Empty({ icon = 'check', title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={22} />
      </span>
      <b>{title}</b>
      {children ? <span>{children}</span> : null}
    </div>
  );
}

export function Skeleton({ h = 120 }: { h?: number }) {
  return <div className="skeleton" style={{ height: h }} />;
}

export function ConnectionPill({ connected }: { connected: boolean }) {
  return (
    <span className={`conn ${connected ? 'ok' : 'down'}`} title={connected ? 'Conectat live la server' : 'Fără legătură: reîncerc'}>
      <span className="conn-dot" />
      {connected ? 'Live' : 'Offline'}
    </span>
  );
}

// Notificări mici în colț (erori, confirmări).
type Toast = { id: number; text: string; tone: 'ok' | 'error' };
const ToastCtx = createContext<(text: string, tone?: 'ok' | 'error') => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 5000 : 2600);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            <Icon name={t.tone === 'ok' ? 'check' : 'warn'} size={16} />
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);

/** Rulează o acțiune pe server și arată eroarea ca toast, dacă apare. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(
    async <T,>(key: string, fn: () => Promise<T>, ok?: string): Promise<T | null> => {
      setBusy(key);
      try {
        const out = await fn();
        if (ok) toast(ok);
        return out;
      } catch (e) {
        toast((e as Error).message, 'error');
        return null;
      } finally {
        setBusy(null);
      }
    },
    [toast],
  );
  return { busy, run };
}
