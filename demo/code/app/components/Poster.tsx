import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { PosterVariant } from '../types';

// Local stand-in for event posters (no image assets are available). Dark and pink treatment only.
const STOPS: Record<PosterVariant, [string, string]> = {
  galaxia: ['#FF8FCF', '#4B7FD6'],
  nebula: ['#2147A8', '#0B1650'],
  kpop: ['#101010', '#3A1235'],
  retrograde: ['#5B1FA8', '#14062E'],
  irina: ['#B4488F', '#1B1450'],
  luis: ['#6D5430', '#140D06'],
  soon: ['#1A1A1A', '#0E0E0E'],
};

type Props = {
  variant: PosterVariant;
  label?: string;
  labelSize?: number;
  style?: StyleProp<ViewStyle>;
};

export function Poster({ variant, label, labelSize = 14, style }: Props) {
  const [from, to] = STOPS[variant];
  const id = `poster-${variant}`;
  return (
    <View style={[styles.box, style]} accessibilityElementsHidden importantForAccessibility="no">
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {label ? (
        <Text
          style={[styles.label, { fontSize: labelSize, lineHeight: labelSize * 1.1 }]}
          numberOfLines={2}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111111',
  },
  label: {
    color: '#FFFFFF',
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.5,
    paddingHorizontal: 6,
  },
});
