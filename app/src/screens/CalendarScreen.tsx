import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Poster } from '../components/Poster';
import { WeekSelector } from '../components/WeekSelector';
import { week1Days, weeks, type CalendarDay } from '../data';
import { useFood } from '../food/store';
import { shellStrings } from '../i18n';
import type { Lang } from '../types';
import { colors, spacing, weight } from '../theme';

const COLUMN_WIDTH = 168;

function DayColumn({ item, lang }: { item: CalendarDay; lang: Lang }) {
  const { event } = item;
  return (
    <View style={styles.column}>
      <View style={styles.dayHead}>
        <Text style={styles.dayName}>{item.day[lang]}</Text>
        <Text style={styles.dayDate}>{item.date[lang]}</Text>
      </View>
      <View style={styles.card}>
        {event ? (
          <>
            <Poster variant={event.poster} label={event.posterLabel} labelSize={20} style={styles.poster} />
            <View style={styles.info}>
              <Text style={styles.eventTitle} numberOfLines={2}>
                {event.title}
              </Text>
              <Text style={styles.eventDate}>{event.date[lang]}</Text>
              <View style={styles.tag}>
                <Text style={styles.tagText}>{event.tag}</Text>
              </View>
            </View>
          </>
        ) : (
          <>
            <Poster variant="soon" label={shellStrings[lang].soon} labelSize={14} style={styles.poster} />
            <View style={styles.info} />
          </>
        )}
      </View>
    </View>
  );
}

export function CalendarScreen() {
  const lang = useFood((x) => x.lang);
  const s = shellStrings[lang];
  const [weekId, setWeekId] = useState(1);
  const week = weeks.find((w) => w.id === weekId) ?? weeks[0];

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.padded}>
        <Text style={styles.title} accessibilityRole="header">
          {s.calendar}
        </Text>
        <Text style={styles.year}>2027</Text>
        <Text style={styles.subtitle}>{s.calendarSub}</Text>
      </View>

      <View style={styles.selector}>
        <WeekSelector weeks={weeks} selectedId={weekId} lang={lang} onSelect={setWeekId} />
      </View>

      <Text style={[styles.weekHeading, styles.padded]}>
        <Text style={styles.weekPink}>{week.label[lang]} </Text>
        {week.heading[lang]}
      </Text>

      {weekId === 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.columns}
        >
          {week1Days.map((d) => (
            <DayColumn key={d.id} item={d} lang={lang} />
          ))}
        </ScrollView>
      ) : (
        <Text style={[styles.empty, styles.padded]}>
          {s.noEvents}
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingTop: 14, paddingBottom: 16 },
  padded: { paddingHorizontal: spacing.inset },
  title: { color: colors.textPrimary, fontSize: 34, fontWeight: weight.black },
  year: { color: colors.textPrimary, fontSize: 28, fontWeight: weight.heavy, marginTop: 22 },
  subtitle: { color: colors.textPrimary, fontSize: 15, fontWeight: weight.heavy, marginTop: 12 },
  selector: { marginTop: 18 },
  weekHeading: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: weight.heavy,
    marginTop: 20,
  },
  weekPink: { color: colors.accentPink },
  empty: { color: colors.textMuted, fontSize: 14, marginTop: 16 },
  columns: { paddingHorizontal: spacing.inset, gap: 12, marginTop: 14 },
  column: { width: COLUMN_WIDTH },
  dayHead: {
    height: 50,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.outlineStrong,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayName: { color: colors.textPrimary, fontSize: 15, fontWeight: weight.black },
  dayDate: { color: colors.textPrimary, fontSize: 15, fontWeight: weight.bold, marginTop: 1 },
  card: {
    marginTop: 10,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: '#1F1F1F',
  },
  poster: { width: '100%', height: 250 },
  info: { padding: 10, minHeight: 100 },
  eventTitle: { color: colors.textPrimary, fontSize: 15, lineHeight: 21, fontWeight: weight.heavy },
  eventDate: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: '#2A2A2A',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 8,
  },
  tagText: { color: colors.textMuted, fontSize: 12, fontWeight: weight.bold },
});
