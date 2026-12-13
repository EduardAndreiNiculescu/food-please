import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinkLine, OutlineButton, PrimaryButton } from '../components/Buttons';
import { NibiruMark } from '../components/NibiruMark';
import { Palms } from '../components/Palms';
import { Segmented } from '../components/Segmented';
import { useFood } from '../food/store';
import { shellStrings, welcomeStrings } from '../i18n';
import { colors, spacing, weight } from '../theme';
import type { Lang } from '../types';

const LANGS = [
  { value: 'ro', label: 'RO' },
  { value: 'en', label: 'EN' },
] as const;

type Props = {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onContinueAsGuest: () => void;
};

export function WelcomeScreen({ lang, onLangChange, onContinueAsGuest }: Props) {
  const insets = useSafeAreaInsets();
  const t = welcomeStrings[lang];
  const soon = () => useFood.getState().showToast(shellStrings[lang].notInDemo, 'info');

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }]}>
      <Palms />

      <View style={styles.topRow}>
        <Segmented options={LANGS} value={lang} onChange={onLangChange} />
      </View>

      <View style={styles.center}>
        <NibiruMark size={68} />
        <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit>
          {t.title}
        </Text>
        <Text style={styles.description}>{t.description}</Text>

        <View style={styles.buttons}>
          <PrimaryButton label={t.register} onPress={soon} />
          <OutlineButton label={t.guest} onPress={onContinueAsGuest} />
        </View>
      </View>

      <LinkLine prefix={t.haveAccount} label={t.login} onPress={soon} prefixStyle={styles.footerPrefix} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  topRow: { alignItems: 'flex-end', paddingHorizontal: 16, paddingTop: 12 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.inset,
    paddingBottom: 36,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: weight.black,
    textAlign: 'center',
    marginTop: 26,
  },
  description: {
    color: colors.textMuted,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginTop: 14,
    maxWidth: 320,
  },
  buttons: { alignSelf: 'stretch', gap: 10, marginTop: 28 },
  footerPrefix: { color: colors.textMuted },
});
