// Comanda live: estimarea, etapele, lockerul care se deschide din aplicație și ce mănânci (macronutrienții).
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import type { RootStackParamList } from '../../navigation';
import { haptic } from '../../native';
import { itemPhoto } from '../../shared/photos';
import { LOCKER_ZONE } from '../../shared/seed';
import { loadLevel, type MenuItem, type Order } from '../../shared/types';
import { colors, food, radius, weight } from '../../theme';
import { get, post } from '../api';
import { countdown, formatLei, hhmm, mins } from '../format';
import { cancelMockOrder, mockMenu, openMockOrder } from '../mock';
import { serverNow, useFood } from '../store';
import { LEVEL_COLOR, MacroBar, MacroBreakdown, PhotoTile, PressableScale, RoundButton, ScreenHeader, Skeleton, SlideToOpen, T, useT } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'Order'>;

const STEP_OF: Record<Order['status'], number> = {
  placed: 0,
  accepted: 1,
  preparing: 2,
  ready: 3,
  in_locker: 3,
  picked_up: 4,
  rejected: -1,
  cancelled: -1,
  expired: -1,
};

function useTicker(ms: number) {
  const [, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

export function OrderScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const t = useT();
  const insets = useSafeAreaInsets();
  const order = useFood((s) => s.orders[id]);
  const vendor = useFood((s) => s.vendors.find((v) => v.id === s.orders[id]?.vendorId));
  const deviceId = useFood((s) => s.deviceId);
  const menu = useFood((s) => s.menus[s.orders[id]?.vendorId ?? '']);
  const [opening, setOpening] = useState(false);
  const [opened, setOpened] = useState(false);
  useTicker(1000);

  useEffect(() => {
    if (id.startsWith('mock-')) return;
    get<Order>(`/orders/${id}`)
      .then((o) => useFood.getState().upsertOrder(o))
      .catch(() => {});
  }, [id]);

  // Macronutrienții vin din meniu; dacă nu-l avem pe telefon, îl cerem.
  const vendorId = order?.vendorId;
  useEffect(() => {
    if (!vendorId || useFood.getState().menus[vendorId]) return;
    if (id.startsWith('mock-') || useFood.getState().mock) {
      useFood.getState().setMenu(vendorId, mockMenu(vendorId));
      return;
    }
    get<MenuItem[]>(`/vendors/${vendorId}/menu`)
      .then((m) => useFood.getState().setMenu(vendorId, m))
      .catch(() => {});
  }, [id, vendorId]);

  const nutrition = useMemo(() => {
    if (!order || !menu) return null;
    const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    const perLine: Record<string, MenuItem> = {};
    for (const l of order.lines) {
      const it = menu.find((m) => m.id === l.itemId);
      if (!it) continue;
      perLine[l.itemId] = it;
      sum.kcal += it.kcal * l.qty;
      sum.protein += it.protein * l.qty;
      sum.carbs += it.carbs * l.qty;
      sum.fat += it.fat * l.qty;
    }
    return { sum, perLine };
  }, [order, menu]);

  if (!order) {
    return (
      <View style={styles.root}>
        <ScreenHeader onBack={navigation.goBack} title={t.order} />
        <Skeleton height={220} style={styles.pad} />
      </View>
    );
  }

  const now = serverNow();
  const kitchen = order.status === 'placed' || order.status === 'accepted' || order.status === 'preparing' || order.status === 'ready';
  const remaining = order.etaAt !== null ? order.etaAt - now : null;
  const level = remaining !== null ? loadLevel(remaining / 60_000) : 'free';
  const step = STEP_OF[order.status];
  const failed = step < 0;
  const total = order.etaAt && order.createdAt ? Math.max(1, order.etaAt - order.createdAt) : 1;
  // Comenzile salvate înainte de numerele de ușă n-au lockerNo deloc.
  const door = typeof order.lockerNo === 'number' ? String(order.lockerNo) : order.lockerId;
  const progress = kitchen && remaining !== null ? Math.min(0.97, Math.max(0.04, 1 - remaining / total)) : order.status === 'in_locker' || order.status === 'picked_up' ? 1 : 0;

  const open = async () => {
    setOpening(true);
    try {
      if (order.id.startsWith('mock-')) openMockOrder(order.id);
      else useFood.getState().upsertOrder(await post<Order>(`/orders/${order.id}/open`, { deviceId }));
      haptic('success');
      setOpened(true);
    } catch (e) {
      haptic('error');
      useFood.getState().showToast((e as Error).message, 'error');
    } finally {
      setOpening(false);
    }
  };

  const cancel = () =>
    Alert.alert(t.cancelOrder, t.cancelConfirm, [
      { text: t.keep, style: 'cancel' },
      {
        text: t.cancelOrder,
        style: 'destructive',
        onPress: () => {
          if (order.id.startsWith('mock-')) {
            if (!cancelMockOrder(order.id)) useFood.getState().showToast(t.cantCancel, 'error');
            return;
          }
          post<Order>(`/orders/${order.id}/cancel`, { deviceId })
            .then((o) => useFood.getState().upsertOrder(o))
            .catch((e: Error) => useFood.getState().showToast(e.message, 'error'));
        },
      },
    ]);

  const reorder = () => {
    const s = useFood.getState();
    s.clearCart();
    order.lines.forEach((l) => s.addToCart(order.vendorId, l.itemId, l.qty, true));
    navigation.navigate('Cart');
  };

  const stepTimes = [order.createdAt, order.acceptedAt, order.preparingAt, order.inLockerAt, order.pickedUpAt];

  return (
    <View style={styles.root}>
      <ScreenHeader
        onBack={navigation.goBack}
        title={`${t.order} ${order.code}`}
        subtitle={order.vendorName}
        right={
          <RoundButton
            icon="pin"
            label={t.seeOnMap}
            onPress={() => {
              useFood.getState().focusOnMap(order.vendorId);
              navigation.popToTop();
            }}
          />
        }
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, order.status === 'in_locker' && styles.heroLocker, failed && styles.heroFailed]}>
          <T style={styles.status}>{t.status[order.status]}</T>
          {kitchen ? (
            <>
              <T style={styles.etaLabel}>{t.etaLabel}</T>
              <T style={[styles.eta, { color: order.status === 'placed' ? colors.textPrimary : LEVEL_COLOR[level] }]}>
                {remaining !== null ? `~${mins(remaining)} min` : '…'}
              </T>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${progress * 100}%` }]} />
              </View>
              <View style={styles.liveRow}>
                <View style={styles.liveDot} />
                <T style={styles.live}>{t.updated}</T>
              </View>
              {order.status === 'ready' && door ? (
                <View style={styles.goingRow}>
                  <Icon name="lock" size={14} color={colors.accentPink} />
                  <T style={styles.going}>{t.goingTo(door)}</T>
                </View>
              ) : null}
            </>
          ) : null}

          {order.status === 'in_locker' && door ? (
            <View style={styles.locker}>
              <View style={styles.lockerRow}>
                <View style={styles.lockerDoor} accessibilityLabel={t.lockerTitle(door)}>
                  <T style={styles.lockerDoorLabel}>{t.lockerLabel}</T>
                  <T style={styles.lockerDoorNo} adjustsFontSizeToFit numberOfLines={1}>
                    {door}
                  </T>
                </View>
                <View style={styles.flex}>
                  <T style={styles.lockerTitle}>{t.lockerTitle(door)}</T>
                  <T style={styles.lockerZone}>{LOCKER_ZONE.name}</T>
                  {order.expiresAt ? <T style={styles.lockerSub}>{t.expiresIn(countdown(order.expiresAt - now))}</T> : null}
                </View>
              </View>
              <View style={styles.holdRow}>
                <Icon name="clock" size={15} color={colors.accentGold} />
                <T style={styles.holdText}>{t.lockerHold}</T>
              </View>
              <SlideToOpen label={t.slide} onComplete={open} busy={opening} done={opened} doneLabel={t.opened} />
            </View>
          ) : null}

          {order.status === 'picked_up' ? (
            <View style={styles.done}>
              <View style={styles.doneIcon}>
                <Icon name="check" size={34} color={colors.onAccent} strokeWidth={3} />
              </View>
              {order.pickedUpAt && now - order.pickedUpAt < 3 * 60_000 && order.lockerId ? (
                <PressableScale onPress={open} style={styles.secondary} accessibilityLabel={t.openAgain}>
                  <Icon name="unlock" size={16} color={colors.accentPink} />
                  <T style={styles.secondaryText}>{t.openAgain}</T>
                </PressableScale>
              ) : null}
            </View>
          ) : null}

          {failed ? <T style={styles.failedHint}>{t.refunded}</T> : null}
        </View>

        {!failed ? (
          <View style={styles.steps}>
            {t.steps.map((label, i) => {
              const doneStep = i <= step;
              const current = i === step && order.status !== 'picked_up';
              const at = stepTimes[i];
              return (
                <View key={label} style={styles.stepRow}>
                  <View style={styles.stepRail}>
                    <View style={[styles.stepDot, doneStep && styles.stepDotDone, current && styles.stepDotCurrent]}>
                      {doneStep && !current ? <Icon name="check" size={12} color={colors.onAccent} strokeWidth={3} /> : null}
                    </View>
                    {i < t.steps.length - 1 ? <View style={[styles.stepLine, i < step && styles.stepLineDone]} /> : null}
                  </View>
                  <T style={[styles.stepLabel, doneStep && styles.stepLabelDone, current && styles.stepLabelCurrent]}>{current && order.status === 'ready' ? t.status.ready : label}</T>
                  <T style={styles.stepTime}>{at && doneStep ? hhmm(at) : ''}</T>
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={styles.lines}>
          {order.lines.map((l) => {
            const it = nutrition?.perLine[l.itemId];
            return (
              <View key={l.itemId} style={styles.line}>
                <PhotoTile uri={itemPhoto(l.itemId)} category={vendor?.category} color={vendor?.color} glyphSize={18} style={styles.linePhoto} />
                <T style={styles.lineQty}>{l.qty}×</T>
                <View style={styles.flex}>
                  <T style={styles.lineName}>{l.name}</T>
                  {it && it.kcal > 0 ? (
                    <View style={styles.lineMacroRow}>
                      <MacroBar protein={it.protein} carbs={it.carbs} fat={it.fat} height={4} style={styles.lineMacro} />
                      <T style={styles.lineKcal}>{it.kcal * l.qty} kcal</T>
                    </View>
                  ) : null}
                </View>
                <T style={styles.linePrice}>{formatLei(l.price * l.qty)}</T>
              </View>
            );
          })}
          <View style={[styles.line, styles.lineTotal]}>
            <T style={styles.totalLabel}>{t.total}</T>
            <T style={styles.total}>{formatLei(order.total)}</T>
          </View>
          {nutrition && nutrition.sum.kcal > 0 ? (
            <View style={styles.nutrition}>
              <T style={styles.nutritionTitle}>{t.nutrition}</T>
              <MacroBreakdown kcal={nutrition.sum.kcal} protein={nutrition.sum.protein} carbs={nutrition.sum.carbs} fat={nutrition.sum.fat} caption={t.wholeOrder} />
            </View>
          ) : null}
        </View>

        {kitchen ? (
          <View style={styles.note}>
            <Icon name="bell" size={18} color={colors.accentPink} />
            <T style={styles.noteText}>{t.notifyWhy}</T>
          </View>
        ) : null}

        {order.status === 'placed' ? (
          <PressableScale onPress={cancel} style={styles.cancel} accessibilityLabel={t.cancelOrder}>
            <T style={styles.cancelText}>{t.cancelOrder}</T>
          </PressableScale>
        ) : order.status === 'accepted' || order.status === 'preparing' ? (
          <View style={styles.noCancel}>
            <Icon name="lock" size={14} color={colors.textDim} />
            <T style={styles.noCancelText}>{t.cantCancel}</T>
          </View>
        ) : null}
        {order.status === 'picked_up' || failed ? (
          <PressableScale onPress={reorder} style={styles.secondaryWide} accessibilityLabel={t.orderAgain}>
            <Icon name="refresh" size={16} color={colors.accentPink} />
            <T style={styles.secondaryText}>{t.orderAgain}</T>
          </PressableScale>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  pad: { margin: 16 },
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 14, paddingTop: 6 },
  hero: { padding: 20, borderRadius: 24, backgroundColor: food.card, borderWidth: 1, borderColor: food.hairline, gap: 6 },
  heroLocker: { borderColor: colors.accentPink, backgroundColor: 'rgba(255,148,202,0.07)' },
  heroFailed: { borderColor: 'rgba(255,92,122,0.5)' },
  status: { color: colors.textPrimary, fontSize: 24, fontWeight: weight.black, letterSpacing: -0.3 },
  etaLabel: { color: colors.textMuted, fontSize: 13, fontWeight: weight.black, letterSpacing: 1, textTransform: 'uppercase', marginTop: 10 },
  eta: { fontSize: 64, fontWeight: weight.black, letterSpacing: -2, fontVariant: ['tabular-nums'], lineHeight: 70 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceRaised, overflow: 'hidden', marginTop: 8 },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.accentPink },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: food.free },
  live: { color: colors.textDim, fontSize: 13, fontWeight: weight.bold },
  locker: { gap: 16, marginTop: 10 },
  lockerRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  lockerDoor: { width: 104, height: 104, borderRadius: 24, backgroundColor: colors.accentPink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  lockerDoorLabel: { color: colors.onAccent, fontSize: 12, fontWeight: weight.black, letterSpacing: 2, opacity: 0.7 },
  lockerDoorNo: { color: colors.onAccent, fontSize: 54, lineHeight: 60, fontWeight: weight.black, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  lockerTitle: { color: colors.textPrimary, fontSize: 26, fontWeight: weight.black, letterSpacing: -0.5 },
  lockerZone: { color: colors.textMuted, fontSize: 14, fontWeight: weight.bold, marginTop: 2 },
  lockerSub: { color: colors.accentPink, fontSize: 15, fontWeight: weight.heavy, marginTop: 6, fontVariant: ['tabular-nums'] },
  holdRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: 'rgba(255,214,107,0.08)' },
  holdText: { flex: 1, color: colors.accentGold, fontSize: 14, fontWeight: weight.heavy },
  goingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  going: { color: colors.accentPink, fontSize: 14, fontWeight: weight.heavy },
  done: { alignItems: 'flex-start', gap: 14, marginTop: 8 },
  doneIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: food.free, alignItems: 'center', justifyContent: 'center' },
  failedHint: { color: colors.textMuted, fontSize: 15 },
  steps: { padding: 18, borderRadius: radius.card, backgroundColor: food.card, borderWidth: 1, borderColor: food.hairline },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 40 },
  stepRail: { alignItems: 'center', width: 22 },
  stepDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.outlineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  stepDotDone: { backgroundColor: colors.accentPink, borderColor: colors.accentPink },
  stepDotCurrent: { backgroundColor: colors.background, borderColor: colors.accentPink, borderWidth: 6 },
  stepLine: { width: 2, flex: 1, minHeight: 18, backgroundColor: colors.outlineStrong },
  stepLineDone: { backgroundColor: colors.accentPink },
  stepLabel: { flex: 1, color: colors.textDim, fontSize: 16, fontWeight: weight.bold, marginTop: 1 },
  stepLabelDone: { color: colors.textMuted },
  stepLabelCurrent: { color: colors.textPrimary, fontWeight: weight.black },
  stepTime: { color: colors.textDim, fontSize: 13, fontWeight: weight.bold, marginTop: 3, fontVariant: ['tabular-nums'] },
  lines: { padding: 16, borderRadius: radius.card, backgroundColor: food.card, borderWidth: 1, borderColor: food.hairline, gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  linePhoto: { width: 40, height: 40, borderRadius: 10 },
  lineQty: { color: colors.accentPink, fontSize: 15, fontWeight: weight.black, width: 28 },
  lineName: { color: colors.textPrimary, fontSize: 15, fontWeight: weight.heavy },
  lineMacroRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 },
  lineMacro: { width: 64 },
  lineKcal: { color: colors.textDim, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  nutrition: { gap: 12, paddingTop: 16, marginTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline },
  nutritionTitle: { color: colors.textMuted, fontSize: 13, fontWeight: weight.bold, letterSpacing: 0.6, textTransform: 'uppercase' },
  linePrice: { color: colors.textMuted, fontSize: 15, fontWeight: weight.bold, fontVariant: ['tabular-nums'] },
  lineTotal: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline, paddingTop: 10 },
  totalLabel: { flex: 1, color: colors.textMuted, fontSize: 15, fontWeight: weight.heavy },
  total: { color: colors.textPrimary, fontSize: 20, fontWeight: weight.black },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, backgroundColor: food.card, borderWidth: 1, borderColor: food.hairline },
  noteText: { flex: 1, color: colors.textMuted, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  cancel: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 18 },
  cancelText: { color: food.busy, fontSize: 15, fontWeight: weight.black },
  noCancel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12 },
  noCancelText: { flexShrink: 1, color: colors.textDim, fontSize: 13, fontWeight: weight.bold, textAlign: 'center' },
  secondary: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(255,148,202,0.5)' },
  secondaryWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(255,148,202,0.5)' },
  secondaryText: { color: colors.accentPink, fontSize: 15, fontWeight: weight.black },
});
