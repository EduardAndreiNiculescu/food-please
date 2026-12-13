import type { ReactNode } from 'react';
import { Link, usePath } from '../lib/router';
import { useConnected } from '../lib/socket';
import { Icon, NibiruMark, type IconName } from './Icons';
import { ConnectionPill } from './ui';

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Standuri', icon: 'grid' },
  { to: '/organizator', label: 'Organizator', icon: 'star' },
  { to: '/demo', label: 'Demo', icon: 'stage' },
  { to: '/health', label: 'Sănătate', icon: 'heart' },
];

export function Shell({ children, title, actions, back }: { children: ReactNode; title?: ReactNode; actions?: ReactNode; back?: string }) {
  const path = usePath();
  const connected = useConnected();
  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-left">
          {back ? (
            <Link to={back} className="icon-btn" title="Înapoi">
              <Icon name="back" size={20} />
            </Link>
          ) : null}
          <Link to="/" className="brand" title="Nibiru Food">
            <NibiruMark size={30} />
            <span className="brand-text">
              NIBIRU <b>FOOD</b>
            </span>
          </Link>
          {title ? <span className="topbar-title">{title}</span> : null}
        </div>
        <nav className="topnav" aria-label="Pagini">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} ariaLabel={n.label} className={`topnav-item ${path === n.to ? 'active' : ''}`}>
              <Icon name={n.icon} size={16} />
              <span>{n.label}</span>
            </Link>
          ))}
        </nav>
        <div className="topbar-right">
          {actions}
          <ConnectionPill connected={connected} />
        </div>
      </header>
      <main className="page">{children}</main>
    </div>
  );
}
