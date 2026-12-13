import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import type { Week } from '../data';
import type { Lang } from '../types';
import { colors, spacing, weight } from '../theme';

type Props = { weeks: Week[]; selectedId: number; lang: Lang; onSelect: (id: number) => void };

export function WeekSelector({ weeks, selectedId, lang, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist"
    >
      {weeks.map((w) => {
        const selected = w.id === selectedId;
        return (
          <Pressable
            key={w.id}
            accessibilityRole="tab"
            accessibilityLabel={`${w.label[lang]}, ${w.range[lang]}`}
            accessibilityState={{ selected }}
            onPress={() => onSelect(w.id)}
            style={[styles.pill, selected ? styles.pillOn : styles.pillOff]}
          >
            <Text style={[styles.name, selected ? styles.onText : styles.offText]}>{w.label[lang]}</Text>
            <Text style={[styles.range, selected ? styles.onText : styles.offText]}>{w.range[lang]}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: spacing.inset, gap: 10 },
  pill: {
    width: 138,
    height: 52,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pillOn: { backgroundColor: colors.accentPink, borderColor: colors.accentPink },
  pillOff: { backgroundColor: colors.background, borderColor: colors.outlineStrong },
  name: { fontSize: 16, fontWeight: weight.black },
  range: { fontSize: 13, fontWeight: weight.bold, marginTop: 2 },
  onText: { color: colors.onAccent },
  offText: { color: colors.textPrimary },
});
