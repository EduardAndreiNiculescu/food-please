// Router minimal pe History API: panoul are doar câteva pagini.
import type { MouseEvent, ReactNode } from 'react';
import { useSyncExternalStore } from 'react';

const BASE = '/panel';
const listeners = new Set<() => void>();

export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  history.replaceState(null, '', BASE + to);
  void opts;
  listeners.forEach((l) => l());
  window.scrollTo({ top: 0 });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener('popstate', cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('popstate', cb);
  };
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, () => location.pathname.replace(/^\/panel(\.html)?/, '') || '/');
}

export function Link({ to, className, children, title, ariaLabel }: { to: string; className?: string; children: ReactNode; title?: string; ariaLabel?: string }) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  };
  return (
    <a href={BASE + to} className={className} onClick={onClick} title={title} aria-label={ariaLabel}>
      {children}
    </a>
  );
}
