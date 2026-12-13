import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { EventListCard } from '../components/EventListCard';
import { SearchField } from '../components/SearchField';
import { festivals } from '../data';
import { useFood } from '../food/store';
import { shellStrings } from '../i18n';
import { colors, spacing, weight } from '../theme';

export function EventsScreen() {
  const s = shellStrings[useFood((x) => x.lang)];
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = festivals.filter((f) => `${f.title} ${f.venue ?? ''}`.toLowerCase().includes(q));
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title} accessibilityRole="header">
        {s.events}
      </Text>
      <SearchField placeholder={s.search} variant="large" value={query} onChangeText={setQuery} />
      <Text style={styles.sub} accessibilityRole="header">
        {s.festivals}
      </Text>
      <View style={styles.list}>
        {list.map((f) => (
          <EventListCard key={f.id} festival={f} onPress={() => useFood.getState().showToast(s.notInDemo, 'info')} />
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.inset, paddingTop: 14, paddingBottom: 16 },
  title: { color: colors.textPrimary, fontSize: 34, fontWeight: weight.black, marginBottom: 14 },
  sub: { color: colors.textPrimary, fontSize: 24, fontWeight: weight.black, marginTop: 20 },
  list: { gap: 16, marginTop: 14 },
});
