// Produsul, într-o foaie care urcă de jos: poza mare, macronutrienții cu bara colorată, alergenii, cantitatea.
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import type { RootStackParamList } from '../../navigation';
import { haptic } from '../../native';
import { itemPhoto } from '../../shared/photos';
import { colors, food, weight } from '../../theme';
import { formatLei } from '../format';
import { useFood } from '../store';
import { Glass, MacroBreakdown, PhotoTile, PressableScale, PrimaryCTA, QtyStepper, Scrim, T, useT } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'Item'>;

export function ItemScreen({ route, navigation }: Props) {
  const { vendorId, itemId } = route.params;
  const t = useT();
  const insets = useSafeAreaInsets();
  const item = useFood((s) => s.menus[vendorId]?.find((i) => i.id === itemId));
  const vendor = useFood((s) => s.vendors.find((v) => v.id === vendorId));
  const [qty, setQty] = useState(1);

  if (!item) return <View style={styles.root} />;

  const add = (replace = false) => {
    const res = useFood.getState().addToCart(vendorId, itemId, qty, replace);
    if (res === 'conflict') {
      const s = useFood.getState();
      const from = s.vendors.find((v) => v.id === s.cart.vendorId)?.name ?? '';
      Alert.alert(t.replaceCartTitle, t.replaceCartBody(from, vendor?.name ?? ''), [
        { text: t.cancel, style: 'cancel' },
        { text: t.replace, style: 'destructive', onPress: () => add(true) },
      ]);
      return;
    }
    haptic('success');
    navigation.goBack();
  };

  const allergens = item.allergens.length > 0 ? item.allergens.join(', ') : null;

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <PhotoTile uri={itemPhoto(item.id, 'hero')} category={vendor?.category} color={vendor?.color} glyphSize={72} style={styles.hero}>
          <Scrim from={0.32} strength={0.35} />
          <View style={styles.grabber} />
          <PressableScale onPress={navigation.goBack} outerStyle={styles.closeWrap} accessibilityLabel={t.cancel} scaleTo={0.9}>
            <Glass style={styles.close}>
              <Icon name="close" size={18} />
            </Glass>
          </PressableScale>
        </PhotoTile>
        <View style={styles.content}>
          <T style={styles.name}>{item.name}</T>
          <View style={styles.metaRow}>
            <T style={styles.price}>{formatLei(item.price)}</T>
            {vendor ? (
              <T style={styles.meta} numberOfLines={1}>
                {vendor.name} · {t.prepTime} ~{Math.max(1, Math.round(item.prepMin))} {t.min}
              </T>
            ) : null}
          </View>
          {item.description ? <T style={styles.desc}>{item.description}</T> : null}

          {item.kcal > 0 ? (
            <View style={styles.block}>
              <T style={styles.blockTitle}>{t.nutrition}</T>
              <MacroBreakdown kcal={item.kcal} protein={item.protein} carbs={item.carbs} fat={item.fat} caption={t.perPortion} />
            </View>
          ) : null}

          <View style={styles.block}>
            <T style={styles.blockTitle}>{t.allergens}</T>
            <T style={styles.allergens}>{allergens ? allergens.charAt(0).toUpperCase() + allergens.slice(1) : t.noAllergens}</T>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <QtyStepper value={qty} onChange={setQty} min={1} />
        <View style={styles.flex}>
          <PrimaryCTA label={t.add} sub={formatLei(item.price * qty)} onPress={() => add()} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: food.card },
  flex: { flex: 1 },
  hero: { width: '100%', height: 320 },
  grabber: { position: 'absolute', top: 8, width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)' },
  closeWrap: { position: 'absolute', top: 16, right: 16 },
  close: { width: 36, height: 36, justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 },
  name: { color: colors.textPrimary, fontSize: 28, fontWeight: weight.heavy, letterSpacing: -0.6 },
  metaRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 6 },
  price: { color: colors.textPrimary, fontSize: 20, fontWeight: weight.bold, fontVariant: ['tabular-nums'] },
  meta: { flex: 1, color: colors.textMuted, fontSize: 14, fontWeight: '500' },
  desc: { color: colors.textPrimary, opacity: 0.86, fontSize: 16, lineHeight: 23, marginTop: 14 },
  block: { marginTop: 22, paddingTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#2A2A2A', gap: 12 },
  blockTitle: { color: colors.textMuted, fontSize: 13, fontWeight: weight.bold, letterSpacing: 0.6, textTransform: 'uppercase' },
  allergens: { color: colors.textPrimary, fontSize: 16, lineHeight: 22 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline, backgroundColor: food.card },
});
