// Coșul: estimarea „dacă comanzi acum”, alternativa mai rapidă și valul de după concert.
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import type { RootStackParamList } from '../../navigation';
import { itemPhoto, vendorPhoto } from '../../shared/photos';
import { loadLevel, type Quote } from '../../shared/types';
import { colors, food, weight } from '../../theme';
import { post } from '../api';
import { formatLei } from '../format';
import { FullNotice } from '../components';
import { cartSummary, useFood } from '../store';
import { EmptyState, Hairline, LEVEL_COLOR, PhotoTile, PressableScale, PrimaryCTA, QtyStepper, ScreenHeader, Spinner, T, useT } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'Cart'>;

export function CartScreen({ navigation }: Props) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const cart = useFood((s) => s.cart);
  const menus = useFood((s) => s.menus);
  const mock = useFood((s) => s.mock);
  const vendor = useFood((s) => s.vendors.find((v) => v.id === s.cart.vendorId));
  const { count, total } = cartSummary({ cart, menus });
  const [quote, setQuote] = useState<Quote | null>(null);
  const items = cart.vendorId ? menus[cart.vendorId] ?? [] : [];
  const key = JSON.stringify(cart.lines);

  useEffect(() => {
    if (!cart.vendorId || cart.lines.length === 0) return;
    // Fără server (sau dacă cererea pică) arătăm estimarea live a standului, nu un spinner la nesfârșit.
    const fallback: Quote | null = vendor ? { vendorId: vendor.id, etaMin: vendor.etaMin, etaMaxMin: vendor.etaMaxMin, full: vendor.full, reason: '', afterSet: null, alternative: null } : null;
    if (mock) {
      setQuote(fallback);
      return;
    }
    const timer = setTimeout(() => {
      post<Quote>('/quote', { vendorId: cart.vendorId, items: cart.lines })
        .then(setQuote)
        .catch(() => setQuote(fallback));
    }, 250);
    return () => clearTimeout(timer);
  }, [key, cart.vendorId, mock]); // eslint-disable-line react-hooks/exhaustive-deps

  if (count === 0 || !cart.vendorId) {
    return (
      <View style={styles.root}>
        <ScreenHeader onBack={navigation.goBack} title={t.cart} />
        <EmptyState icon="cart" title={t.emptyCart} hint={t.emptyCartHint} />
      </View>
    );
  }

  const level = quote ? loadLevel(quote.etaMin) : 'free';

  return (
    <View style={styles.root}>
      <ScreenHeader onBack={navigation.goBack} title={t.cart} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.vendorRow}>
          {vendor ? <PhotoTile uri={vendorPhoto(vendor.id, 'thumb')} category={vendor.category} color={vendor.color} glyphSize={20} style={styles.vendorPhoto} /> : null}
          <View style={styles.flex}>
            <T style={styles.vendorName} numberOfLines={1}>
              {vendor?.name}
            </T>
            <T style={styles.vendorSub}>{t.items(count)}</T>
          </View>
        </View>

        {vendor?.full ? <FullNotice vendor={vendor} onPick={(id) => navigation.navigate('Vendor', { id })} /> : null}

        {!vendor?.full ? <View style={styles.quote}>
          <View style={styles.flex}>
            <T style={styles.quoteLabel}>{t.ready}</T>
            <T style={styles.quoteHint}>{t.readyHint}</T>
          </View>
          {quote ? (
            <View style={styles.quoteRight}>
              <T style={[styles.quoteValue, { color: LEVEL_COLOR[level] }]}>~{quote.etaMin}</T>
              <T style={styles.quoteUnit}>min</T>
            </View>
          ) : (
            <Spinner color={colors.accentPink} />
          )}
        </View> : null}

        {quote?.alternative && !vendor?.full ? (
          <PressableScale
            onPress={() => navigation.navigate('Vendor', { id: quote.alternative!.vendorId })}
            style={styles.alt}
            accessibilityLabel={t.faster(quote.alternative.vendorName, quote.alternative.etaMin)}
          >
            <Icon name="bolt" size={18} color={food.free} />
            <T style={styles.altText}>{t.faster(quote.alternative.vendorName, quote.alternative.etaMin)}</T>
            <T style={styles.altCta}>{t.fasterCta}</T>
          </PressableScale>
        ) : null}

        {quote?.afterSet && !vendor?.full ? (
          <View style={styles.wave}>
            <Icon name="flame" size={16} color={colors.accentGold} />
            <T style={styles.waveText}>{t.afterSet(quote.afterSet.artist, quote.afterSet.inMin, quote.afterSet.etaMin)}</T>
          </View>
        ) : null}

        <View style={styles.lines}>
          {cart.lines.map((l, i) => {
            const it = items.find((x) => x.id === l.itemId);
            if (!it) return null;
            return (
              <View key={l.itemId}>
                {i > 0 ? <Hairline inset={72} /> : null}
                <View style={styles.line}>
                  <PhotoTile uri={itemPhoto(it.id)} category={vendor?.category} color={vendor?.color} glyphSize={20} style={styles.linePhoto} />
                  <View style={styles.lineBody}>
                    <T style={styles.lineName} numberOfLines={2}>
                      {it.name}
                    </T>
                    <T style={styles.lineTotal}>{formatLei(it.price * l.qty)}</T>
                  </View>
                  <QtyStepper compact value={l.qty} onChange={(q) => useFood.getState().setQty(l.itemId, q)} />
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.totalRow}>
          <T style={styles.totalLabel}>{t.total}</T>
          <T style={styles.total}>{formatLei(total)}</T>
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {vendor?.available ? (
          <PrimaryCTA label={t.continuePay} sub={formatLei(total)} onPress={() => navigation.navigate('Checkout')} />
        ) : (
          <PrimaryCTA
            label={t.fullCart}
            onPress={() => {
              useFood.getState().setTab('food');
              navigation.popToTop();
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: 18, gap: 14, paddingTop: 4 },
  vendorRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  vendorPhoto: { width: 48, height: 48, borderRadius: 12 },
  vendorName: { color: colors.textPrimary, fontSize: 22, fontWeight: weight.heavy, letterSpacing: -0.4 },
  vendorSub: { color: colors.textMuted, fontSize: 14, fontWeight: '500', marginTop: 1 },
  quote: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, borderRadius: 18, backgroundColor: '#121212' },
  quoteLabel: { color: colors.textPrimary, fontSize: 17, fontWeight: weight.bold },
  quoteHint: { color: colors.textMuted, fontSize: 13, lineHeight: 18, marginTop: 3 },
  quoteRight: { alignItems: 'flex-end' },
  quoteValue: { fontSize: 40, lineHeight: 44, fontWeight: weight.heavy, letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  quoteUnit: { color: colors.textMuted, fontSize: 13, fontWeight: '600', marginTop: -2 },
  alt: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 13, borderRadius: 14, backgroundColor: 'rgba(74,222,128,0.09)' },
  altText: { flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  altCta: { color: food.free, fontSize: 15, fontWeight: weight.heavy },
  wave: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  waveText: { flex: 1, color: colors.accentGold, fontSize: 14, fontWeight: '600', lineHeight: 19 },
  lines: { marginTop: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  linePhoto: { width: 60, height: 60, borderRadius: 12 },
  lineBody: { flex: 1, gap: 4 },
  lineName: { color: colors.textPrimary, fontSize: 16, fontWeight: weight.bold },
  lineTotal: { color: colors.textMuted, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#262626' },
  totalLabel: { color: colors.textMuted, fontSize: 16, fontWeight: weight.bold },
  total: { color: colors.textPrimary, fontSize: 24, fontWeight: weight.heavy, fontVariant: ['tabular-nums'] },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(0,0,0,0.94)', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline },
});
