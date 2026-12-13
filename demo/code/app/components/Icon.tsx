import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home'
  | 'ticket'
  | 'pin'
  | 'calendar'
  | 'user'
  | 'search'
  | 'bell'
  | 'cart'
  | 'close'
  | 'arrow'
  | 'ring'
  | 'food'
  | 'receipt'
  | 'clock'
  | 'lock'
  | 'unlock'
  | 'back'
  | 'chevron'
  | 'plus'
  | 'minus'
  | 'check'
  | 'bolt'
  | 'star'
  | 'settings'
  | 'card'
  | 'info'
  | 'refresh'
  | 'warn'
  | 'wifi'
  | 'leaf'
  | 'flame';

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
};

// Un singur set de iconițe linie, 24 x 24. Cele noi (FOOD) păstrează stilul celor din design.
const PATHS: Partial<Record<IconName, string[]>> = {
  home: ['M4 10.5 12 3.5l8 7V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z'],
  bell: ['M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0'],
  close: ['M6 6l12 12M18 6 6 18'],
  arrow: ['M5 12h14M13 6l6 6-6 6'],
  food: ['M7 3v7.5a2.5 2.5 0 0 0 2.5 2.5V21', 'M4.5 3v6a2.5 2.5 0 0 0 2.5 2.5', 'M9.5 3v6A2.5 2.5 0 0 1 7 11.5', 'M17.5 21V3c-2.2 1.2-3.5 3.6-3.5 7v4h3.5'],
  receipt: ['M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z', 'M9 8h6M9 12h6M9 16h3'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 2'],
  lock: ['M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
  unlock: ['M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11z', 'M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2'],
  back: ['M15 5l-7 7 7 7'],
  chevron: ['M9 5l7 7-7 7'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  check: ['M4.5 12.5l5 5 10-11'],
  bolt: ['M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z'],
  star: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z'],
  settings: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19.4 13.5a7.7 7.7 0 0 0 0-3l2-1.5-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.6A7.6 7.6 0 0 0 7 6.6l-2.4-1-2 3.4 2 1.5a7.7 7.7 0 0 0 0 3l-2 1.5 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4z'],
  card: ['M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 17V7A1.5 1.5 0 0 1 4 5.5z', 'M2.5 10h19', 'M6.5 15h4'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5.5', 'M12 7.8v.2'],
  refresh: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4.5v4h-4'],
  warn: ['M12 4 2.8 19.5h18.4z', 'M12 10v4', 'M12 16.8v.2'],
  wifi: ['M3 9a13 13 0 0 1 18 0', 'M6 12.5a8.5 8.5 0 0 1 12 0', 'M9 16a4 4 0 0 1 6 0', 'M12 19.5v.1'],
  leaf: ['M5.5 19.5C5 11 10 5 20 4.5c.5 9.5-5 15.5-14.5 15z', 'M5.5 19.5 14 11'],
  flame: ['M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.3-5.4 3.6-7.8.6 1.6 1.5 2.5 2.6 2.9-.3-2.8.7-5.4 3.1-7.4 0 3.9 3.7 6.4 3.7 11.4 0 3.9-2.7 7.1-6.5 7.1z'],
};

export function Icon({ name, size = 24, color = '#FFFFFF', strokeWidth = 2 }: Props) {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  const paths = PATHS[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {paths?.map((d) => <Path key={d} {...common} d={d} />)}
      {name === 'ticket' && (
        <>
          <Path
            {...common}
            d="M4 5h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6V6a1 1 0 0 1 1-1z"
          />
          <Path {...common} d="M14 9.5h3M14 14.5h3" />
        </>
      )}
      {name === 'pin' && (
        <>
          <Path {...common} d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
          <Circle {...common} cx={12} cy={9.5} r={2.5} />
        </>
      )}
      {name === 'calendar' && (
        <>
          <Rect {...common} x={3.5} y={5} width={17} height={15.5} rx={2.5} />
          <Path {...common} d="M3.5 10h17M8 3v4M16 3v4" />
          <Path {...common} d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" />
        </>
      )}
      {name === 'user' && (
        <>
          <Circle {...common} cx={12} cy={8} r={4} />
          <Path {...common} d="M4.5 20.5c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5" />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle {...common} cx={11} cy={11} r={6.5} />
          <Path {...common} d="M16 16l4.5 4.5" />
        </>
      )}
      {name === 'cart' && (
        <>
          <Path {...common} d="M3 4h2.5l2 11h10.5l2-8H6.5" />
          <Circle {...common} cx={9.5} cy={19.5} r={1.3} />
          <Circle {...common} cx={17} cy={19.5} r={1.3} />
        </>
      )}
      {name === 'ring' && (
        <>
          <Circle {...common} cx={12} cy={12} r={8} />
          <Circle {...common} cx={12} cy={12} r={4} />
        </>
      )}
    </Svg>
  );
}
