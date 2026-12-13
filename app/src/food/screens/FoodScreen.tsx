// Tab-ul FOOD: standul PROMOVAT sus, apoi tabela cu standurile la care aștepți cel mai puțin acum.
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutAnimation, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../components/Icon';
import type { RootStackParamList } from '../../navigation';
import { haptic } from '../../native';
import { CATEGORY_LABELS, type Category, type VendorLive } from '../../shared/types';
import { colors, weight } from '../../theme';
import { CartBar, PromotedCard, VendorRow } from '../components';
import { refreshAll } from '../live';
import { activeOrders, useFood } from '../store';
import { ConnectionBanner, EmptyState, Hairline, LiveDot, PressableScale, Skeleton, T, useT } from '../ui';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Filter = 'all' | Category;

const REORDER_EVERY_MS = 30_000;
const IDLE_BEFORE_REORDER_MS = 5_000;

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export function FoodScreen() {
  const t = useT();
  const nav = useNavigation<Nav>();
  const lang = useFood((s) => s.lang);
  const vendors = useFood((s) => s.vendors);
  const menus = useFood((s) => s.menus);
  const hasActive = useFood((s) => activeOrders(s.orders).length > 0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [shown, setShown] = useState<string[]>(() => vendors.map((v) => v.id));
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const lastTouch = useRef(0);

  // Ordinea se schimbă doar când nu deranjează: la intrare, după refresh sau după 5 s fără atingeri.
  const applyOrder = useCallback(() => {
    const ids = useFood.getState().vendors.map((v) => v.id);
    if (same(ids, shownRef.current)) return;
    LayoutAnimation.configureNext(LayoutAnimation.create(320, 'easeInEaseOut', 'opacity'));
    setShown(ids);
  }, []);

  useEffect(applyOrder, [applyOrder]);
  useEffect(() => {
    if (shownRef.current.length === 0 && vendors.length > 0) applyOrder();
  }, [vendors, applyOrder]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (Date.now() - lastTouch.current > IDLE_BEFORE_REORDER_MS) applyOrder();
    }, REORDER_EVERY_MS);
    return () => clearInterval(timer);
  }, [applyOrder]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll();
    setRefreshing(false);
    applyOrder();
  };

  const byId = useMemo(() => new Map(vendors.map((v) => [v.id, v])), [vendors]);
  const ordered = useMemo(() => {
    const list = shown.map((id) => byId.get(id)).filter((v): v is VendorLive => !!v);
    for (const v of vendors) if (!shown.includes(v.id)) list.push(v);
    return list;
  }, [shown, byId, vendors]);

  const categories = useMemo(() => [...new Set(vendors.map((v) => v.category))], [vendors]);
  const q = query.trim().toLowerCase();
  const matches = (v: VendorLive) => {
    if (filter !== 'all' && v.category !== filter) return false;
    if (!q) return true;
    if (`${v.name} ${v.tagline} ${CATEGORY_LABELS[v.category][lang]}`.toLowerCase().includes(q)) return true;
    return (menus[v.id] ?? []).some((i) => i.name.toLowerCase().includes(q));
  };
  const visible = ordered.filter(matches);
  const promoted = q ? undefined : visible.find((v) => v.promoted && v.available);
  const open = visible.filter((v) => v.available && v !== promoted);
  const full = visible.filter((v) => v.full);
  const closed = visible.filter((v) => !v.available && !v.full);

  const goVendor = (id: string) => nav.navigate('Vendor', { id });
  const pick = (f: Filter) => {
    if (f === filter) return;
    haptic('select');
    LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
    setFilter(f);
  };

  const tabs: { key: Filter; label: string }[] = [{ key: 'all', label: t.all }, ...categories.map((c) => ({ key: c as Filter, label: CATEGORY_LABELS[c][lang] }))];

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onTouchStart={() => (lastTouch.current = Date.now())}
        onScrollBeginDrag={() => (lastTouch.current = Date.now())}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentPink} />}
      >
        <View style={styles.titleRow}>
          <Pressable onLongPress={() => nav.navigate('Settings')} delayLongPress={600} style={styles.flex} accessibilityRole="header">
            <T style={styles.title}>{t.title}</T>
          </Pressable>
          <PressableScale onPress={() => nav.navigate('Orders')} style={styles.ordersBtn} accessibilityLabel={t.myOrders}>
            <Icon name="receipt" size={20} />
            {hasActive ? <View style={styles.ordersDot} /> : null}
          </PressableScale>
        </View>

        <ConnectionBanner />

        <View style={styles.search}>
          <Icon name="search" size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel={t.search}
            placeholder={t.search}
            placeholderTextColor={colors.textDim}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            autoCorrect={false}
            maxFontSizeMultiplier={1.2}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.cancel} hitSlop={10} onPress={() => setQuery('')}>
              <Icon name="close" size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={styles.tabsScroll}>
          {tabs.map((tab) => {
            const on = filter === tab.key;
            return (
              <Pressable key={tab.key} onPress={() => pick(tab.key)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }} hitSlop={6}>
                <T style={[styles.tabText, on && styles.tabTextOn]}>{tab.label}</T>
                <View style={[styles.tabLine, on && styles.tabLineOn]} />
              </Pressable>
            );
          })}
        </ScrollView>

        {vendors.length === 0 ? (
          <View style={styles.skeletons}>
            <Skeleton height={212} />
            <Skeleton height={64} />
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        ) : visible.length === 0 ? (
          <EmptyState icon="search" title={t.noResults} hint={t.noResultsHint} />
        ) : (
          <>
            {promoted ? <PromotedCard vendor={promoted} onPress={() => goVendor(promoted.id)} /> : null}

            {open.length > 0 ? (
              <View>
                <View style={styles.sectionHead}>
                  <T style={styles.sectionTitle}>{t.fastest}</T>
                  <View style={styles.live}>
                    <LiveDot />
                    <T style={styles.liveText}>{t.live}</T>
                  </View>
                </View>
                {open.map((v, i) => (
                  <View key={v.id}>
                    {i > 0 ? <Hairline inset={74} /> : null}
                    <VendorRow vendor={v} onPress={() => goVendor(v.id)} />
                  </View>
                ))}
              </View>
            ) : null}

            {full.length > 0 ? (
              <View>
                <View style={styles.sectionHead}>
                  <T style={[styles.sectionTitle, styles.sectionMuted]}>{t.fullNow}</T>
                </View>
                {full.map((v, i) => (
                  <View key={v.id}>
                    {i > 0 ? <Hairline inset={74} /> : null}
                    <VendorRow vendor={v} onPress={() => goVendor(v.id)} />
                  </View>
                ))}
              </View>
            ) : null}

            {closed.length > 0 ? (
              <View>
                <View style={styles.sectionHead}>
                  <T style={[styles.sectionTitle, styles.sectionMuted]}>{t.closedNow}</T>
                </View>
                {closed.map((v, i) => (
                  <View key={v.id}>
                    {i > 0 ? <Hairline inset={74} /> : null}
                    <VendorRow vendor={v} onPress={() => goVendor(v.id)} />
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <CartBar onPress={() => nav.navigate('Cart')} bottom={12} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 96, gap: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.textPrimary, fontSize: 34, fontWeight: weight.heavy, letterSpacing: -0.8 },
  ordersBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#161616', alignItems: 'center', justifyContent: 'center' },
  ordersDot: { position: 'absolute', top: 9, right: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.accentPink, borderWidth: 2, borderColor: '#161616' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#141414' },
  searchInput: { flex: 1, color: colors.textPrimary, fontSize: 16, fontWeight: '500', padding: 0 },
  tabsScroll: { marginHorizontal: -16, flexGrow: 0, marginTop: -4 },
  tabs: { paddingHorizontal: 16, gap: 20 },
  tab: { paddingTop: 4, alignItems: 'center' },
  tabText: { color: colors.textDim, fontSize: 15, fontWeight: weight.bold },
  tabTextOn: { color: colors.textPrimary },
  tabLine: { marginTop: 7, height: 2, alignSelf: 'stretch', borderRadius: 1, backgroundColor: 'transparent' },
  tabLineOn: { backgroundColor: colors.accentPink },
  skeletons: { gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 2 },
  sectionTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: weight.heavy, letterSpacing: -0.3 },
  sectionMuted: { color: colors.textMuted },
  live: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveText: { color: colors.textMuted, fontSize: 11, fontWeight: weight.heavy, letterSpacing: 1.4 },
});
