import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Festival } from '../data';
import { colors, weight } from '../theme';
import { useFood } from '../food/store';
import { shellStrings } from '../i18n';
import { Poster } from './Poster';

type Props = { festival: Festival; onPress?: () => void };

export function EventListCard({ festival, onPress }: Props) {
  const lang = useFood((x) => x.lang);
  const s = shellStrings[lang];
  const { title, dates, poster, posterLabel, featured, fromPrice, nights, monthlyFrom } = festival;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={styles.card}
    >
      <Poster variant={poster} label={posterLabel} labelSize={15} style={styles.poster} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.dates}>{dates[lang]}</Text>
        {featured ? (
          <View style={styles.tag}>
            <Text style={styles.tagText}>{s.featured}</Text>
          </View>
        ) : null}
        <Text style={styles.from}>
          {s.from(fromPrice?.[lang] ?? '', nights ?? 0)} →
        </Text>
        <View style={styles.pill}>
          <Text style={styles.pillText}>{s.instalments(monthlyFrom?.[lang] ?? '')}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 8,
    overflow: 'hidden',
    minHeight: 162,
  },
  poster: { width: 114, alignSelf: 'stretch' },
  body: { flex: 1, paddingHorizontal: 16, paddingVertical: 16 },
  title: { color: colors.textPrimary, fontSize: 19, fontWeight: weight.heavy },
  dates: { color: colors.textMuted, fontSize: 14, marginTop: 4 },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: '#2A2A2A',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 8,
  },
  tagText: { color: colors.textMuted, fontSize: 12, fontWeight: weight.bold },
  from: { color: colors.accentPink, fontSize: 14, fontWeight: weight.heavy, marginTop: 8 },
  pill: {
    backgroundColor: colors.accentPink,
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 6,
  },
  pillText: { color: colors.onAccent, fontSize: 13, lineHeight: 16, fontWeight: weight.heavy },
});
