import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { shellStrings, welcomeStrings } from '../i18n';
import { useFood } from '../food/store';
import { STRINGS } from '../food/strings';
import type { RootStackParamList } from '../navigation';
import { LinkLine, PrimaryButton } from '../components/Buttons';
import { NibiruMark } from '../components/NibiruMark';
import { colors, spacing, weight } from '../theme';

const LANGS = [
  { value: 'ro', label: 'RO' },
  { value: 'en', label: 'EN' },
] as const;

type Props = { onRegister?: () => void };

export function ProfileScreen({ onRegister }: Props) {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const lang = useFood((s) => s.lang);
  const t = STRINGS[lang];
  const s = shellStrings[lang];
  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <Text style={styles.header} accessibilityRole="header">
          {s.account}
        </Text>
        <Segmented options={LANGS} value={lang} onChange={(l) => useFood.setState({ lang: l })} />
      </View>

      <View style={styles.center}>
        <NibiruMark size={68} />
        <Text style={styles.title}>{welcomeStrings[lang].title}</Text>
        <Text style={styles.description}>
          {s.accountBody}
        </Text>
        <PrimaryButton label={s.registerFree} onPress={onRegister} style={styles.button} />
        <LinkLine label={s.haveAccount} onPress={onRegister} />
        <Pressable accessibilityRole="button" onPress={() => nav.navigate('Orders')} style={styles.orders}>
          <Icon name="receipt" size={18} color={colors.accentPink} />
          <Text style={styles.ordersText}>{t.myOrders}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.inset, paddingTop: 14 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  header: { color: colors.textPrimary, fontSize: 34, fontWeight: weight.black },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  title: {
    color: colors.textPrimary,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: weight.black,
    textAlign: 'center',
    marginTop: 26,
  },
  description: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 14,
    maxWidth: 290,
  },
  button: { marginTop: 26, marginBottom: 20 },
  orders: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 26, height: 44, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1, borderColor: colors.outline },
  ordersText: { color: colors.textPrimary, fontSize: 15, fontWeight: weight.heavy },
});
