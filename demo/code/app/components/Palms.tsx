import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

const FROND = 'M0 0 C18 -16 52 -18 82 -2 C54 -8 24 -6 0 0 Z';

function Palm({ x, y, scale, angles }: { x: number; y: number; scale: number; angles: number[] }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d="M-3 200 C-2 140 4 80 0 0 L5 0 C9 80 4 140 5 200 Z" fill="#141414" />
      {angles.map((a) => (
        <Path key={a} d={FROND} fill="#171717" transform={`rotate(${a})`} />
      ))}
    </G>
  );
}

// Subtle side silhouettes behind the welcome content.
export function Palms() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height={340} viewBox="0 0 384 340" preserveAspectRatio="xMidYMin slice">
        <Palm x={44} y={150} scale={1.2} angles={[-170, -140, -110, -70, -35, -5, 25]} />
        <Palm x={8} y={236} scale={0.9} angles={[-160, -120, -80, -40, 0, 30]} />
        <Palm x={338} y={96} scale={1.3} angles={[-175, -145, -115, -75, -40, -10, 20]} />
        <Palm x={290} y={218} scale={0.9} angles={[-165, -125, -85, -45, -5, 30]} />
      </Svg>
    </View>
  );
}
