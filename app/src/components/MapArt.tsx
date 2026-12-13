import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';

// Locally drawn night-map placeholder: park ground, paths, venue blocks. No map SDK, no network.
export function MapArt() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 384 700" preserveAspectRatio="xMidYMid slice">
      <Rect x={0} y={0} width={384} height={700} fill="#1A1B30" />

      {/* Grass areas */}
      <Ellipse cx={90} cy={260} rx={110} ry={90} fill="#10261D" />
      <Ellipse cx={300} cy={300} rx={90} ry={70} fill="#10261D" />
      <Ellipse cx={80} cy={560} rx={120} ry={70} fill="#10261D" />
      <Ellipse cx={170} cy={540} rx={44} ry={40} fill="#14301F" />
      <Ellipse cx={300} cy={540} rx={44} ry={40} fill="#14301F" />

      {/* Paths */}
      <G stroke="#34364E" strokeWidth={18} strokeLinecap="round" fill="none">
        <Path d="M-10 330 C90 300 140 380 230 410 C300 432 350 470 400 470" />
        <Path d="M200 190 C190 280 170 340 150 420 C140 480 130 520 120 600" />
        <Path d="M20 200 C80 230 150 220 260 200 C320 190 360 200 400 210" />
        <Path d="M-10 480 C60 520 120 500 200 520" />
      </G>
      <G stroke="#2A2C44" strokeWidth={8} strokeLinecap="round" fill="none">
        <Path d="M60 120 C120 160 240 150 330 130" />
      </G>

      {/* Venue blocks */}
      <G>
        <Rect x={150} y={455} width={34} height={30} fill="#33323F" />
        <Rect x={118} y={510} width={42} height={36} fill="#26252F" />
        <Rect x={316} y={560} width={30} height={28} fill="#22222C" />
        <Rect x={106} y={575} width={30} height={34} fill="#22222C" />
        <Rect x={150} y={600} width={130} height={36} fill="#1E1D1B" />
        <Rect x={156} y={606} width={118} height={24} fill="#2B2418" />
        <Ellipse cx={216} cy={618} rx={34} ry={7} fill="#5A5648" />
        <Rect x={310} y={375} width={26} height={74} fill="#C9CAD6" />
        <Rect x={332} y={436} width={40} height={26} fill="#4A3A3E" />
      </G>
      <G>
        <Rect x={70} y={238} width={20} height={14} fill="#B8424A" />
        <Rect x={100} y={240} width={22} height={16} fill="#D7B84F" />
        <Rect x={146} y={236} width={20} height={22} fill="#2F9BD8" />
        <Rect x={176} y={248} width={22} height={14} fill="#D6D6D6" />
        <Rect x={228} y={222} width={18} height={16} fill="#B8424A" />
        <Rect x={256} y={228} width={24} height={14} fill="#33334A" />
        <Rect x={286} y={234} width={26} height={16} fill="#D7B84F" />
        <Rect x={46} y={300} width={14} height={14} fill="#E56BB0" />
        <Rect x={34} y={340} width={12} height={10} fill="#D7B84F" />
      </G>
      <G>
        <Circle cx={60} cy={410} r={5} fill="#B8424A" />
        <Circle cx={90} cy={380} r={4} fill="#2F9BD8" />
        <Circle cx={18} cy={470} r={5} fill="#E8E6D0" />
        <Circle cx={240} cy={420} r={7} fill="#E8E6D0" />
        <Circle cx={278} cy={396} r={7} fill="#E8E6D0" />
      </G>
    </Svg>
  );
}

type PinProps = { label?: string; color: string; textColor?: string; left: number; top: number };

// Pins stay upright in both 3D and 2D, so they are drawn outside the tilted layer.
export function MapPin({ label, color, textColor = '#FFFFFF', left, top }: PinProps) {
  return (
    <View style={[styles.pin, { left, top }]} pointerEvents="none">
      <Svg width={46} height={58} viewBox="0 0 40 50">
        <Path
          d="M20 48 C20 48 3 31 3 19 a17 17 0 0 1 34 0 C37 31 20 48 20 48 Z"
          fill={color}
          stroke="rgba(255,255,255,0.55)"
          strokeWidth={1.5}
        />
      </Svg>
      {label ? <Text style={[styles.pinLabel, { color: textColor }]}>{label}</Text> : null}
    </View>
  );
}

export const MAP_BACKGROUND = colors.mapNight;

const styles = StyleSheet.create({
  pin: { position: 'absolute', width: 46, height: 58, alignItems: 'center' },
  pinLabel: { position: 'absolute', top: 14, fontSize: 11, fontWeight: '900' },
});
