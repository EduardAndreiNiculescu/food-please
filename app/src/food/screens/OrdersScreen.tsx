import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import type { RootStackParamList } from '../../navigation';
import { vendorPhoto } from '../../shared/photos';
import { ACTIVE_STATUSES } from '../../shared/types';
import { colors, food, radius, weight } from '../../theme';
import { formatLei, hhmm, mins } from '../format';
import { serverNow, useFood } from '../store';
import { EmptyState, PhotoTile, PressableScale, ScreenHeader, T, useT } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'Orders'>;

export function OrdersScreen({ navigation }: Props) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const orders = useFood((s) => s.orders);
  const vendors = useFood((s) => s.vendors);
  const list = useMemo(
    () =>
      Object.values(orders).sort(
        (a, b) => Number(ACTIVE_STATUSES.includes(b.status)) - Number(ACTIVE_STATUSES.includes(a.status)) || b.createdAt - a.createdAt,
      ),
    [orders],
  );
  const now = serverNow();

  return (
    <View style={styles.root}>
      <ScreenHeader onBack={navigation.goBack} title={t.myOrders} />
      {list.length === 0 ? (
        <EmptyState icon="receipt" title={t.noOrders} hint={t.noOrdersHint} />
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
          {list.map((o) => {
            const active = ACTIVE_STATUSES.includes(o.status);
            const kitchen = active && o.status !== 'in_locker';
            const v = vendors.find((x) => x.id === o.vendorId);
            return (
              <PressableScale key={o.id} onPress={() => navigation.navigate('Order', { id: o.id })} style={[styles.row, active && styles.rowActive]} accessibilityLabel={`${o.code} ${o.vendorName}`}>
                <PhotoTile uri={vendorPhoto(o.vendorId, 'thumb')} category={v?.category} color={v?.color} glyphSize={24} style={styles.photo} />
                <View style={styles.flex}>
                  <View style={styles.top}>
                    <T style={styles.code}>{o.code}</T>
                    <T style={styles.vendor} numberOfLines={1}>
                      {o.vendorName}
                    </T>
                  </View>
                  <T style={styles.lines} numberOfLines={1}>
                    {o.lines.map((l) => `${l.qty}× ${l.name}`).join(', ')}
                  </T>
                  <View style={styles.bottom}>
                    <T
                      style={[
                        styles.status,
                        {
                          color:
                            o.status === 'in_locker'
                              ? colors.accentPink
                              : active
                                ? colors.accentGold
                                : o.status === 'picked_up'
                                  ? food.free
                                  : o.status === 'cancelled' || o.status === 'rejected' || o.status === 'expired'
                                    ? food.busy
                                    : colors.textMuted,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {kitchen && o.etaAt && o.status !== 'placed' ? t.dockReady(mins(o.etaAt - now)) : o.status === 'picked_up' ? t.steps[4] : t.status[o.status]}
                    </T>
                    <T style={styles.meta}>
                      {hhmm(o.createdAt)} · {formatLei(o.total)}
                    </T>
                  </View>
                </View>
                <Icon name="chevron" size={18} color={colors.textMuted} />
              </PressableScale>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1, gap: 6 },
  content: { padding: 16, gap: 10 },
  photo: { width: 60, height: 60, borderRadius: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingRight: 16, borderRadius: radius.card, backgroundColor: '#121212' },
  rowActive: { backgroundColor: 'rgba(255,148,202,0.1)' },
  status: { flex: 1, fontSize: 14, fontWeight: weight.bold },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  code: { color: colors.textPrimary, fontSize: 19, fontWeight: weight.black, fontVariant: ['tabular-nums'] },
  vendor: { flex: 1, color: colors.textMuted, fontSize: 15, fontWeight: weight.heavy },
  lines: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meta: { flexShrink: 0, color: colors.textDim, fontSize: 13, fontWeight: weight.bold },
});
