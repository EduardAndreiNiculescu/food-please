// Standul: poza mare care se întinde la tras în jos, cât aștepți acum și meniul cu macronutrienți.
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import type { RootStackParamList } from '../../navigation';
import { haptic } from '../../native';
import { itemPhoto, vendorPhoto } from '../../shared/photos';
import { LOCKER_ZONE } from '../../shared/seed';
import type { MenuItem } from '../../shared/types';
import { colors, food, weight } from '../../theme';
import { get } from '../api';
import { CartBar, FullNotice } from '../components';
import { formatLei, hhmm, priceRange } from '../format';
import { mockMenu } from '../mock';
import { useFood } from '../store';
import { Glass, Hairline, LEVEL_COLOR, MacroBar, PhotoTile, PressableScale, RollingNumber, Scrim, Skeleton, T, useT } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'Vendor'>;

const COVER = 300;

export function VendorScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const t = useT();
  const insets = useSafeAreaInsets();
  const vendor = useFood((s) => s.vendors.find((v) => v.id === id));
  const items = useFood((s) => s.menus[id]);
  const cart = useFood((s) => s.cart);
  const mock = useFood((s) => s.mock);
  const [error, setError] = useState<string | null>(null);
  const scrollY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (mock) {
      if (!useFood.getState().menus[id]) useFood.getState().setMenu(id, mockMenu(id));
      return;
    }
    get<MenuItem[]>(`/vendors/${id}/menu`)
      .then((m) => useFood.getState().setMenu(id, m))
      .catch((e: Error) => {
        if (!useFood.getState().menus[id]) setError(e.message);
      });
  }, [id, mock]);

  const sections = useMemo(() => {
    const out = new Map<string, MenuItem[]>();
    for (const it of items ?? []) out.set(it.section, [...(out.get(it.section) ?? []), it]);
    return [...out.entries()];
  }, [items]);

  const qtyInCart = (itemId: string) => (cart.vendorId === id ? cart.lines.find((l) => l.itemId === itemId)?.qty ?? 0 : 0);

  const quickAdd = (item: MenuItem) => {
    const res = useFood.getState().addToCart(id, item.id, 1);
    if (res === 'conflict') {
      const from = useFood.getState().vendors.find((v) => v.id === cart.vendorId)?.name ?? '';
      Alert.alert(t.replaceCartTitle, t.replaceCartBody(from, vendor?.name ?? ''), [
        { text: t.cancel, style: 'cancel' },
        { text: t.replace, style: 'destructive', onPress: () => useFood.getState().addToCart(id, item.id, 1, true) },
      ]);
      return;
    }
    haptic('light');
  };

  const openMap = () => {
    useFood.getState().focusOnMap(id);
    navigation.popToTop();
  };

  // Poza se întinde când tragi în jos și urcă mai încet decât lista (parallax).
  const coverTranslate = scrollY.interpolate({ inputRange: [-COVER, 0, COVER], outputRange: [-COVER / 2, 0, COVER * 0.4], extrapolate: 'clamp' });
  const coverScale = scrollY.interpolate({ inputRange: [-COVER, 0, 1], outputRange: [2, 1, 1], extrapolate: 'clamp' });
  const barOpacity = scrollY.interpolate({ inputRange: [COVER - insets.top - 110, COVER - insets.top - 60], outputRange: [0, 1], extrapolate: 'clamp' });

  const buttons = (
    <View style={[styles.topButtons, { top: insets.top + 6 }]} pointerEvents="box-none">
      <PressableScale onPress={navigation.goBack} accessibilityLabel={t.back} scaleTo={0.9}>
        <Glass style={styles.roundGlass}>
          <Icon name="back" size={20} />
        </Glass>
      </PressableScale>
      <PressableScale onPress={openMap} accessibilityLabel={t.seeOnMap} scaleTo={0.9}>
        <Glass style={styles.roundGlass}>
          <Icon name="pin" size={18} />
        </Glass>
      </PressableScale>
    </View>
  );

  if (!vendor) {
    return (
      <View style={styles.root}>
        <Skeleton height={COVER} style={styles.coverSkeleton} />
        {buttons}
      </View>
    );
  }

  const paused = !vendor.available;
  const surgeEta = vendor.surge && vendor.surge.inMin > 0 ? Math.round(vendor.etaMin * vendor.surge.factor + 2) : null;

  return (
    <View style={styles.root}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
      >
        <Animated.View style={[styles.cover, { transform: [{ translateY: coverTranslate }, { scale: coverScale }] }]}>
          <PhotoTile uri={vendorPhoto(vendor.id, 'hero')} category={vendor.category} color={vendor.color} glyphSize={72} style={StyleSheet.absoluteFill}>
            <Scrim from={0.45} strength={0.55} />
          </PhotoTile>
        </Animated.View>

        <View style={styles.sheet}>
          <T style={styles.name}>{vendor.name}</T>
          <T style={styles.tagline}>{vendor.tagline}</T>

          <View style={styles.facts}>
            <View style={styles.fact}>
              {paused ? (
                <T style={styles.factValue} numberOfLines={1}>
                  {vendor.full ? `${vendor.queue}/${vendor.maxActive}` : vendor.pausedUntil ? hhmm(vendor.pausedUntil) : t.closed}
                </T>
              ) : (
                <View style={styles.factWait}>
                  <RollingNumber value={vendor.etaMin} height={24} align="left" style={styles.factValue} />
                  <T style={styles.factUnit}> min</T>
                  <View style={[styles.factDot, { backgroundColor: LEVEL_COLOR[vendor.level] }]} />
                </View>
              )}
              <T style={styles.factLabel}>{vendor.full ? t.activeOrders : paused && vendor.pausedUntil ? t.backAt : t.wait}</T>
            </View>
            <View style={styles.factDivider} />
            <View style={styles.fact}>
              <T style={styles.factValue} numberOfLines={1} adjustsFontSizeToFit>
                {priceRange(vendor.priceMin, vendor.priceMax)}
              </T>
              <T style={styles.factLabel}>{t.prices}</T>
            </View>
            <View style={styles.factDivider} />
            <View style={styles.fact}>
              <T style={styles.factValue} numberOfLines={1} adjustsFontSizeToFit>
                {LOCKER_ZONE.name.replace(/^Lockere\s+/, '')}
              </T>
              <T style={styles.factLabel}>{t.pickup}</T>
            </View>
          </View>

          {vendor.full ? (
            <View style={styles.notice}>
              <FullNotice vendor={vendor} onPick={(next) => navigation.replace('Vendor', { id: next })} />
            </View>
          ) : null}

          {surgeEta && vendor.surge && !paused ? (
            <View style={styles.surge}>
              <Icon name="flame" size={16} color={colors.accentGold} />
              <T style={styles.surgeText}>{t.afterSet(vendor.surge.artist, vendor.surge.inMin, surgeEta)}</T>
            </View>
          ) : null}

          {vendor.description ? <T style={styles.description}>{vendor.description}</T> : null}

          {!items ? (
            error ? (
              <T style={styles.error}>{error}</T>
            ) : (
              <View style={styles.skeletons}>
                <Skeleton height={104} />
                <Skeleton height={104} />
                <Skeleton height={104} />
              </View>
            )
          ) : (
            sections.map(([section, list]) => (
              <View key={section} style={styles.section}>
                <T style={styles.sectionTitle}>{section}</T>
                {list.map((it, i) => {
                  const qty = qtyInCart(it.id);
                  const off = !it.available || paused;
                  return (
                    <View key={it.id}>
                      {i > 0 ? <Hairline /> : null}
                      <PressableScale
                        onPress={() => navigation.navigate('Item', { vendorId: id, itemId: it.id })}
                        style={styles.item}
                        scaleTo={0.985}
                        accessibilityLabel={`${it.name}, ${formatLei(it.price)}`}
                        disabled={off}
                      >
                        <View style={styles.itemBody}>
                          <T style={styles.itemName} numberOfLines={2}>
                            {it.name}
                          </T>
                          {it.popular ? <T style={styles.popular}>{t.mostOrdered}</T> : null}
                          {it.description ? (
                            <T style={styles.itemDesc} numberOfLines={2}>
                              {it.description}
                            </T>
                          ) : null}
                          <View style={styles.priceRow}>
                            <T style={styles.price}>{formatLei(it.price)}</T>
                            {it.kcal > 0 ? <T style={styles.kcal}>{it.kcal} kcal</T> : null}
                          </View>
                          {it.kcal > 0 ? <MacroBar protein={it.protein} carbs={it.carbs} fat={it.fat} height={4} style={styles.itemMacro} /> : null}
                        </View>
                        <View style={styles.itemMedia}>
                          <PhotoTile uri={itemPhoto(it.id)} category={vendor.category} color={vendor.color} glyphSize={30} style={styles.itemPhoto} />
                        </View>
                      </PressableScale>
                      <View style={styles.addWrap} pointerEvents="box-none">
                        <PressableScale
                          onPress={() => quickAdd(it)}
                          style={[styles.add, qty > 0 && styles.addOn]}
                          accessibilityLabel={`${t.add} ${it.name}`}
                          scaleTo={0.85}
                          disabled={off}
                        >
                          {qty > 0 ? <T style={styles.addQty}>{qty}</T> : <Icon name="plus" size={18} color={colors.onAccent} strokeWidth={2.6} />}
                        </PressableScale>
                      </View>
                    </View>
                  );
                })}
              </View>
            ))
          )}
        </View>
      </Animated.ScrollView>

      <Animated.View style={[styles.bar, { height: insets.top + 52, paddingTop: insets.top, opacity: barOpacity }]} pointerEvents="none">
        <T style={styles.barTitle} numberOfLines={1}>
          {vendor.name}
        </T>
      </Animated.View>
      {buttons}
      <CartBar onPress={() => navigation.navigate('Cart')} bottom={insets.bottom + 10} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  coverSkeleton: { borderRadius: 0 },
  cover: { height: COVER, overflow: 'hidden' },
  topButtons: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between' },
  roundGlass: { width: 40, height: 40, justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.18)' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.94)', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#262626', paddingHorizontal: 70 },
  barTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: weight.bold },
  sheet: { marginTop: -24, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.background, paddingHorizontal: 18, paddingTop: 22 },
  name: { color: colors.textPrimary, fontSize: 30, fontWeight: weight.heavy, letterSpacing: -0.8 },
  tagline: { color: colors.textMuted, fontSize: 16, fontWeight: '500', marginTop: 4, lineHeight: 22 },
  facts: { flexDirection: 'row', alignItems: 'stretch', marginTop: 18, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#262626' },
  fact: { flex: 1, gap: 3, paddingRight: 8 },
  factDivider: { width: StyleSheet.hairlineWidth, backgroundColor: '#262626', marginRight: 12 },
  factWait: { flexDirection: 'row', alignItems: 'center' },
  factValue: { color: colors.textPrimary, fontSize: 18, lineHeight: 24, fontWeight: weight.bold, fontVariant: ['tabular-nums'] },
  factUnit: { color: colors.textPrimary, fontSize: 18, lineHeight: 24, fontWeight: weight.bold },
  factDot: { width: 7, height: 7, borderRadius: 4, marginLeft: 7 },
  factLabel: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  notice: { marginTop: 16 },
  surge: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 14 },
  surgeText: { flex: 1, color: colors.accentGold, fontSize: 14, fontWeight: '600', lineHeight: 19 },
  description: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 14 },
  skeletons: { gap: 12, marginTop: 24 },
  error: { color: food.busy, fontSize: 15, fontWeight: weight.bold, marginTop: 24 },
  section: { marginTop: 28 },
  sectionTitle: { color: colors.textPrimary, fontSize: 21, fontWeight: weight.heavy, letterSpacing: -0.3, marginBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 },
  itemBody: { flex: 1, gap: 4 },
  itemName: { color: colors.textPrimary, fontSize: 17, fontWeight: weight.bold, letterSpacing: -0.2 },
  popular: { color: colors.accentGold, fontSize: 12, fontWeight: weight.heavy, letterSpacing: 0.4 },
  itemDesc: { color: '#8A8A8A', fontSize: 14, lineHeight: 19 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  price: { color: colors.textPrimary, fontSize: 16, fontWeight: weight.bold, fontVariant: ['tabular-nums'] },
  kcal: { color: colors.textDim, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  itemMacro: { width: 92, marginTop: 6 },
  itemMedia: { width: 104, height: 104 },
  itemPhoto: { width: 104, height: 104, borderRadius: 16 },
  // Centrat pe rând ca poza (104 px), apoi coborât în colțul ei din dreapta jos.
  addWrap: { position: 'absolute', right: 6, top: 0, bottom: 0, justifyContent: 'center', paddingTop: 58 },
  add: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.textPrimary, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  addOn: { backgroundColor: colors.accentPink },
  addQty: { color: colors.onAccent, fontSize: 16, fontWeight: weight.heavy },
});
