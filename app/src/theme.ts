import type { TextStyle } from 'react-native';

// Values sampled from design-tokens.json (approximate, from compressed video frames).
export const colors = {
  background: '#000000',
  surface: '#111111',
  surfaceAlt: '#101010',
  surfaceRaised: '#1A1A1A',
  textPrimary: '#FFFFFF',
  textMuted: '#A6A6A6',
  textDim: '#7C7C7C',
  accentPink: '#FF94CA',
  accentPinkSoft: '#FD86D4',
  outline: '#383838',
  outlineStrong: '#555555',
  accentGold: '#FFD66B',
  mapNight: '#0A0526',
  mapPurple: '#2D1362',
  onAccent: '#000000',
} as const;

export const radius = {
  card: 18,
  button: 14,
  field: 12,
  chip: 6,
  pill: 999,
} as const;

export const spacing = {
  inset: 18,
} as const;

export const weight: Record<'bold' | 'heavy' | 'black', NonNullable<TextStyle['fontWeight']>> = {
  bold: '700',
  heavy: '800',
  black: '900',
};

export const TAB_BAR_CONTENT_HEIGHT = 42;

// FOOD: culorile pentru cât de aglomerat e un stand și stările comenzii.
export const food = {
  free: '#4ADE80',
  moderate: '#FFD66B',
  busy: '#FF5C7A',
  card: '#111111',
  cardRaised: '#181818',
  hairline: '#262626',
} as const;
