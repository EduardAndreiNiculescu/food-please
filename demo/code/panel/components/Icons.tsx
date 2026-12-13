import type { CSSProperties } from 'react';
import { CATEGORY_GLYPHS } from '../shared/icons';
import type { Category } from '../shared/types';

const PATHS = {
  back: ['M15 5l-7 7 7 7'],
  arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 2'],
  lock: ['M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
  unlock: ['M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11z', 'M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2'],
  flag: ['M5 21V4', 'M5 4.5h11.5l-2 4 2 4H5'],
  ban: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M5.6 5.6l12.8 12.8'],
  bolt: ['M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z'],
  check: ['M4.5 12.5l5 5 10-11'],
  x: ['M6 6l12 12', 'M18 6 6 18'],
  sound: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4z', 'M15.5 9a4.2 4.2 0 0 1 0 6', 'M18 6.5a8 8 0 0 1 0 11'],
  mute: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4z', 'M16 9.5l5 5', 'M21 9.5l-5 5'],
  spark: ['M12 3.5l1.6 4.9 4.9 1.6-4.9 1.6L12 16.5l-1.6-4.9L5.5 10l4.9-1.6z', 'M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z'],
  refresh: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4.5v4h-4'],
  play: ['M8 5.5v13l10-6.5z'],
  pause: ['M8 5.5v13', 'M16 5.5v13'],
  warn: ['M12 4 2.8 19.5h18.4z', 'M12 10v4', 'M12 16.8v.2'],
  wifi: ['M3 9a13 13 0 0 1 18 0', 'M6 12.5a8.5 8.5 0 0 1 12 0', 'M9 16a4 4 0 0 1 6 0', 'M12 19.5v.1'],
  star: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z'],
  grid: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
  chart: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M21 20H3'],
  heart: ['M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  door: ['M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21', 'M4 21h16', 'M14.5 12.5v.1'],
  chat: ['M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z'],
  stage: ['M3 20h18', 'M5 20V9l7-4.5L19 9v11', 'M9.5 20v-5h5v5'],
  phone: ['M8 2.5h8A1.5 1.5 0 0 1 17.5 4v16A1.5 1.5 0 0 1 16 21.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5z', 'M10.5 18.5h3'],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10'],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, stroke = 2, style, className }: { name: IconName; size?: number; stroke?: number; style?: CSSProperties; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style} className={className} aria-hidden="true">
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export function Glyph({ category, size = 22, stroke = 1.9 }: { category: Category; size?: number; stroke?: number }) {
  const g = CATEGORY_GLYPHS[category];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {g.d.map((d) => (
        <path key={d} d={d} />
      ))}
      {g.dots?.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />)}
    </svg>
  );
}

export function NibiruMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Nibiru">
      <circle cx={50} cy={50} r={48} fill="#fff" />
      <path d="M8 38 C30 20 70 22 92 42" stroke="#000" strokeWidth={7} strokeLinecap="round" fill="none" />
      <path d="M6 56 C28 42 58 46 70 58 C78 67 70 78 56 76" stroke="#000" strokeWidth={7} strokeLinecap="round" fill="none" />
      <path d="M26 84 C46 68 72 74 94 60" stroke="#000" strokeWidth={7} strokeLinecap="round" fill="none" />
    </svg>
  );
}
