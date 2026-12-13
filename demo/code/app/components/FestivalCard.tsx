import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, weight } from '../theme';
import type { PosterVariant } from '../types';
import { useFood } from '../food/store';
import { shellStrings } from '../i18n';
import { PrimaryButton } from './Buttons';
import { Poster } from './Poster';

type Props = {
  title: string;
  dates: string;
  poster: PosterVariant;
  posterLabel: string;
  // Price block + action. Omitted for the second Home card, whose lower part is not in the reference.
  pricing?: { fullPrice: string; nowPrice: string; thenLine: string };
  onBuy?: () => void;
};

export function FestivalCard({ title, dates, poster, posterLabel, pricing, onBuy }: Props) {
  const s = shellStrings[useFood((x) => x.lang)];
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Poster variant={poster} label={posterLabel} labelSize={12} style={styles.poster} />
        <View style={styles.headText}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.dates} numberOfLines={2}>
            {dates}
          </Text>
        </View>
      </View>

      {pricing ? (
        <>
          <View style={styles.divider} />
          <View style={styles.priceRow}>
            <View>
              <Text style={styles.fullPrice}>{pricing.fullPrice}</Text>
              <Text style={styles.fullLabel}>{s.fullPrice}</Text>
            </View>
            <View style={styles.instalments}>
              <Text style={styles.instLabel}>{s.inInstalments}</Text>
              <Text style={styles.nowPrice}>{pricing.nowPrice}</Text>
              <Text style={styles.thenLine}>{pricing.thenLine}</Text>
            </View>
          </View>
          <PrimaryButton label={s.buyTicket} onPress={onBuy} style={styles.buy} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: '#222222',
    padding: 14,
  },
  head: { flexDirection: 'row', gap: 16 },
  poster: { width: 82, height: 118, borderRadius: 6 },
  headText: { flex: 1, paddingTop: 10 },
  title: { color: colors.textPrimary, fontSize: 21, lineHeight: 26, fontWeight: weight.heavy },
  dates: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: 6 },
  divider: { height: 1, backgroundColor: '#222222', marginTop: 14 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 14, gap: 12 },
  fullPrice: { color: colors.textPrimary, fontSize: 27, fontWeight: weight.black },
  fullLabel: { color: colors.textMuted, fontSize: 12, fontWeight: weight.bold, marginTop: 6 },
  instalments: { flex: 1, maxWidth: 170 },
  instLabel: { color: colors.textMuted, fontSize: 13, fontWeight: weight.bold },
  nowPrice: { color: colors.accentPink, fontSize: 26, fontWeight: weight.black, marginTop: 2 },
  thenLine: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 6 },
  buy: { marginTop: 10, height: 44, borderRadius: radius.pill },
});
