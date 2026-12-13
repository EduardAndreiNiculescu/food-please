// Grafice mici, desenate direct în SVG (fără bibliotecă).
import { useEffect, useRef, useState } from 'react';
import type { SimRun } from '../shared/types';

const RUN_COLORS: Record<SimRun['key'], string> = {
  baseline: '#7C7C7C',
  ai: '#FFD66B',
  ai_dynamic: '#FF94CA',
};

export function runColor(key: SimRun['key']): string {
  return RUN_COLORS[key];
}

export function BarCompare({ runs, metric, unit, lowerIsBetter = true }: { runs: SimRun[]; metric: (r: SimRun) => number; unit: string; lowerIsBetter?: boolean }) {
  const values = runs.map(metric);
  const max = Math.max(...values, 1);
  const base = values[0];
  return (
    <div className="bars">
      {runs.map((r, i) => {
        const v = values[i];
        const delta = i === 0 || base === 0 ? null : Math.round(((v - base) / base) * 100);
        const good = delta !== null && (lowerIsBetter ? delta < 0 : delta > 0);
        return (
          <div className="bar-row" key={r.key}>
            <span className="bar-label">{r.label}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${Math.max(3, (v / max) * 100)}%`, background: RUN_COLORS[r.key] }} />
            </span>
            <span className="bar-value">
              {v}
              <small>{unit}</small>
              {delta !== null && delta !== 0 ? <em className={good ? 'good' : 'bad'}>{delta > 0 ? `+${delta}` : delta}%</em> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Lățimea reală a containerului, ca textul din grafic să aibă aceeași mărime pe orice ecran. */
function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function QueueChart({ runs }: { runs: SimRun[] }) {
  const [ref, W] = useWidth<HTMLDivElement>(640);
  const H = W < 500 ? 200 : 260;
  const pad = { l: 34, r: 12, t: 12, b: 26 };
  const maxT = Math.max(...runs.flatMap((r) => r.series.map((s) => s.t)), 1);
  const maxQ = Math.max(...runs.flatMap((r) => r.series.map((s) => s.maxQueue)), 4);
  const x = (t: number) => pad.l + (t / maxT) * (W - pad.l - pad.r);
  const y = (q: number) => H - pad.b - (q / maxQ) * (H - pad.t - pad.b);
  const ticks = Array.from({ length: 5 }, (_, i) => Math.round((maxQ / 4) * i));
  return (
    <div ref={ref}>
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Coada maximă în timp">
      {ticks.map((q) => (
        <g key={q}>
          <line x1={pad.l} x2={W - pad.r} y1={y(q)} y2={y(q)} className="chart-grid" />
          <text x={pad.l - 8} y={y(q) + 4} className="chart-tick" textAnchor="end">
            {q}
          </text>
        </g>
      ))}
      {[0, 60, 120, 180, 240].filter((t) => t <= maxT).map((t) => (
        <text key={t} x={x(t)} y={H - 6} className="chart-tick" textAnchor="middle">
          {t} min
        </text>
      ))}
      {runs.map((r) => (
        <polyline
          key={r.key}
          fill="none"
          stroke={RUN_COLORS[r.key]}
          strokeWidth={r.key === 'ai_dynamic' ? 3 : 2}
          strokeLinejoin="round"
          points={r.series.map((s) => `${x(s.t)},${y(s.maxQueue)}`).join(' ')}
        />
      ))}
    </svg>
    </div>
  );
}
