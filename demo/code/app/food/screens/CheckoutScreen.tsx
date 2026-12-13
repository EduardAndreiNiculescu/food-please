// Plata (simulată, doar card) și trimiterea comenzii, cu retry sigur (aceeași cheie de idempotență).
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import type { RootStackParamList } from '../../navigation';
import { haptic } from '../../native';
import { LOCKER_ZONE } from '../../shared/seed';
import type { Order } from '../../shared/types';
import { colors, weight } from '../../theme';
import { ApiError, post } from '../api';
import { formatLei, uid } from '../format';
import { refreshAll, registerDevice } from '../live';
import { createMockOrder } from '../mock';
import { ensurePermission } from '../notifications';
import { cartSummary, useFood } from '../store';
import { PrimaryCTA, ScreenHeader, T, useT } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'Checkout'>;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function InfoRow({ icon, color, children }: { icon: IconName; color: string; children: React.ReactNode }) {
  return (
    <View style={styles.infoRow}>
      <Icon name={icon} size={18} color={color} />
      <T style={styles.infoText}>{children}</T>
    </View>
  );
}

export function CheckoutScreen({ navigation }: Props) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const cart = useFood((s) => s.cart);
  const menus = useFood((s) => s.menus);
  const vendor = useFood((s) => s.vendors.find((v) => v.id === s.cart.vendorId));
  const { count, total } = cartSummary({ cart, menus });
  const [busy, setBusy] = useState(false);
  const idemKey = useRef(`order-${uid()}`).current;

  const pay = async () => {
    const s = useFood.getState();
    if (!s.cart.vendorId || s.cart.lines.length === 0) return;
    setBusy(true);
    try {
      await ensurePermission();
      void registerDevice();
      await wait(700); // procesarea plății (simulată)
      let order: Order | null = null;
      if (s.mock) {
        order = createMockOrder(s.cart.vendorId, s.cart.lines);
      } else {
        for (let attempt = 0; attempt < 3 && !order; attempt++) {
          try {
            order = await post<Order>('/orders', {
              deviceId: s.deviceId,
              vendorId: s.cart.vendorId,
              items: s.cart.lines,
              idempotencyKey: idemKey,
              lang: s.lang,
              payment: { method: 'card', last4: '4242' },
            });
          } catch (e) {
            if (e instanceof ApiError && e.status !== 0) throw e;
            if (attempt === 2) throw e;
            await wait(600 * (attempt + 1));
          }
        }
      }
      if (!order) return;
      haptic('success');
      useFood.getState().upsertOrder(order);
      useFood.getState().clearCart();
      useFood.getState().setTab('food');
      navigation.reset({ index: 1, routes: [{ name: 'Main' }, { name: 'Order', params: { id: order.id } }] });
    } catch (e) {
      haptic('error');
      const code = e instanceof ApiError ? e.code : '';
      if (code === 'vendor_full') {
        // Ultimul loc s-a ocupat între coș și plată: ne întoarcem la coș, unde apare alternativa.
        useFood.getState().showToast(t.fullAtPay(vendor?.name ?? ''), 'error');
        await refreshAll();
        navigation.goBack();
        return;
      }
      useFood.getState().showToast(t.errors[code] ?? (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader onBack={navigation.goBack} title={t.checkout} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <T style={styles.label}>{t.paymentMethod}</T>
        <View style={styles.method}>
          <View style={styles.cardLogo}>
            <T style={styles.cardLogoText}>VISA</T>
          </View>
          <View style={styles.flex}>
            <T style={styles.methodTitle}>Visa •••• 4242</T>
            <T style={styles.methodSub}>{t.defaultCard}</T>
          </View>
          <View style={styles.check}>
            <Icon name="check" size={14} color={colors.onAccent} strokeWidth={3} />
          </View>
        </View>

        <T style={styles.label}>{t.pickupFrom}</T>
        <View style={styles.method}>
          <View style={styles.pinBox}>
            <Icon name="lock" size={18} color={colors.accentPink} />
          </View>
          <View style={styles.flex}>
            <T style={styles.methodTitle}>{LOCKER_ZONE.name}</T>
            <T style={styles.methodSub}>{t.lockerHoldHint}</T>
          </View>
        </View>

        <View style={styles.info}>
          <InfoRow icon="bell" color={colors.accentPink}>
            {t.notifyCheckout}
          </InfoRow>
          <InfoRow icon="clock" color={colors.accentGold}>
            {t.lockerHold}
          </InfoRow>
        </View>

        <View style={styles.summary}>
          <View style={styles.flex}>
            <T style={styles.summaryTitle}>{t.summary}</T>
            <T style={styles.summaryText} numberOfLines={1}>
              {vendor?.name} · {t.items(count)}
            </T>
          </View>
          <T style={styles.summaryTotal}>{formatLei(total)}</T>
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <PrimaryCTA label={busy ? t.paying : t.pay(formatLei(total))} icon="lock" onPress={pay} busy={busy} disabled={count === 0} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 40 },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: weight.bold, letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 18, marginBottom: 10 },
  method: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, backgroundColor: '#121212' },
  cardLogo: { width: 52, height: 36, borderRadius: 7, backgroundColor: '#1A1F71', alignItems: 'center', justifyContent: 'center' },
  cardLogoText: { color: colors.textPrimary, fontSize: 14, fontWeight: weight.black, fontStyle: 'italic', letterSpacing: 0.8 },
  pinBox: { width: 52, height: 36, borderRadius: 7, backgroundColor: 'rgba(255,148,202,0.12)', alignItems: 'center', justifyContent: 'center' },
  methodTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: weight.bold, fontVariant: ['tabular-nums'] },
  methodSub: { color: colors.textMuted, fontSize: 13, fontWeight: '500', marginTop: 2 },
  check: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.accentPink, alignItems: 'center', justifyContent: 'center' },
  info: { gap: 14, marginTop: 24 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  infoText: { flex: 1, color: colors.textMuted, fontSize: 15, lineHeight: 21, fontWeight: '500' },
  summary: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 28, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#262626' },
  summaryTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: weight.bold },
  summaryText: { color: colors.textMuted, fontSize: 14, fontWeight: '500', marginTop: 2 },
  summaryTotal: { color: colors.textPrimary, fontSize: 26, fontWeight: weight.heavy, fontVariant: ['tabular-nums'] },
  footer: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline, backgroundColor: colors.background },
});
