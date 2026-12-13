import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, weight } from '../theme';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  size?: 'small' | 'medium';
  style?: StyleProp<ViewStyle>;
};

// Shared by the RO / EN switch and the 3D / 2D map toggle.
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'small',
  style,
}: Props<T>) {
  const medium = size === 'medium';
  return (
    <View style={[styles.track, medium && styles.trackMedium, style]} accessibilityRole="radiogroup">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityLabel={opt.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(opt.value)}
            style={[styles.segment, medium && styles.segmentMedium, selected && styles.segmentOn]}
          >
            <Text
              style={[
                styles.label,
                medium && styles.labelMedium,
                selected ? styles.labelOn : styles.labelOff,
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceRaised,
    borderRadius: 10,
    padding: 3,
  },
  trackMedium: { borderRadius: radius.pill, padding: 4, backgroundColor: 'rgba(22,22,26,0.88)' },
  segment: {
    minWidth: 40,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentMedium: { minWidth: 54, height: 34, borderRadius: radius.pill },
  segmentOn: { backgroundColor: colors.accentPink },
  label: { fontSize: 13, fontWeight: weight.black },
  labelMedium: { fontSize: 17 },
  labelOn: { color: colors.onAccent },
  labelOff: { color: colors.textMuted },
});
