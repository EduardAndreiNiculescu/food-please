// Setările ascunse pentru demo (apăsare lungă pe titlul „Mâncare”).
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Segmented } from '../../components/Segmented';
import type { RootStackParamList } from '../../navigation';
import { colors, food, radius, weight } from '../../theme';
import type { Lang } from '../../types';
import { get } from '../api';
import { apnsToken, connectLive, refreshAll } from '../live';
import { ensurePermission, show } from '../notifications';
import { DEFAULT_SERVER, useFood, wipeLocal } from '../store';
import { PressableScale, PrimaryCTA, ScreenHeader, T, useT } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const LANGS = [
  { value: 'ro', label: 'RO' },
  { value: 'en', label: 'EN' },
] as const;

export function SettingsScreen({ navigation }: Props) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const s = useFood();
  const [url, setUrl] = useState(s.serverUrl);
  const [result, setResult] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const test = async () => {
    setTesting(true);
    const prev = useFood.getState().serverUrl;
    useFood.setState({ serverUrl: url.trim() });
    try {
      const h = await get<{ server: { ok: boolean }; sockets: { count: number } }>('/health', 4000);
      setResult(h.server.ok ? `OK · ${h.sockets.count} conexiuni` : 'Serverul răspunde, dar are probleme');
      useFood.setState({ forceMock: false });
      connectLive();
    } catch (e) {
      useFood.setState({ serverUrl: prev });
      setResult((e as Error).message);
    } finally {
      setTesting(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader onBack={navigation.goBack} title={t.settings} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <T style={styles.label}>{t.server}</T>
        <TextInput
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder={DEFAULT_SERVER}
          placeholderTextColor={colors.textDim}
          style={styles.input}
          maxFontSizeMultiplier={1.2}
        />
        <View style={styles.row}>
          <PressableScale onPress={() => setUrl(DEFAULT_SERVER)} style={styles.small} accessibilityLabel="Implicit">
            <T style={styles.smallText}>nibiru-server.local</T>
          </PressableScale>
          <View style={styles.flex} />
          <View style={styles.cta}>
            <PrimaryCTA label={t.test} onPress={test} busy={testing} icon="wifi" />
          </View>
        </View>
        {result ? <T style={styles.result}>{result}</T> : null}

        <View style={styles.card}>
          <View style={styles.row}>
            <T style={[styles.text, styles.flex]}>{t.mockMode}</T>
            <Switch
              value={s.forceMock}
              onValueChange={(v) => {
                useFood.setState({ forceMock: v });
                connectLive();
                if (!v) void refreshAll();
              }}
              trackColor={{ true: colors.accentPink, false: colors.surfaceRaised }}
            />
          </View>
          <View style={styles.row}>
            <T style={[styles.text, styles.flex]}>Limba / Language</T>
            <Segmented<Lang> options={LANGS} value={s.lang} onChange={(lang) => useFood.setState({ lang })} />
          </View>
        </View>

        <View style={styles.card}>
          <T style={styles.label}>{t.device}</T>
          <T style={styles.mono} selectable>
            {s.deviceId}
          </T>
          <T style={styles.label}>{t.notifTitle}</T>
          <T style={styles.text}>{s.pushEnabled ? t.pushOn : t.pushOff}</T>
          <T style={styles.mono} numberOfLines={1}>
            APNs: {apnsToken() ? `${apnsToken()!.slice(0, 16)}…` : '—'}
          </T>
          <PressableScale
            onPress={async () => {
              await ensurePermission();
              await show(`test-${Date.now()}`, 'Nibiru Food', s.lang === 'en' ? 'Notifications work.' : 'Notificările merg.', 'test');
            }}
            style={styles.small}
            accessibilityLabel={t.testNotif}
          >
            <T style={styles.smallText}>{t.testNotif}</T>
          </PressableScale>
        </View>

        <PressableScale
          onPress={async () => {
            await wipeLocal();
            connectLive();
            navigation.goBack();
          }}
          style={styles.danger}
          accessibilityLabel={t.resetApp}
        >
          <T style={styles.dangerText}>{t.resetApp}</T>
        </PressableScale>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12 },
  label: { color: colors.textMuted, fontSize: 12, fontWeight: weight.black, letterSpacing: 0.8, textTransform: 'uppercase' },
  input: { height: 52, borderRadius: radius.button, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.outline, paddingHorizontal: 14, color: colors.textPrimary, fontSize: 16, fontWeight: weight.heavy },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cta: { width: 150 },
  small: { alignSelf: 'flex-start', height: 36, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.outlineStrong, justifyContent: 'center' },
  smallText: { color: colors.textPrimary, fontSize: 14, fontWeight: weight.heavy },
  result: { color: colors.accentPink, fontSize: 14, fontWeight: weight.heavy },
  card: { padding: 16, gap: 12, borderRadius: radius.card, backgroundColor: food.card, borderWidth: 1, borderColor: food.hairline },
  text: { color: colors.textPrimary, fontSize: 15, fontWeight: weight.bold },
  mono: { color: colors.textMuted, fontSize: 13, fontFamily: 'Menlo' },
  danger: { alignSelf: 'center', paddingVertical: 14, paddingHorizontal: 18 },
  dangerText: { color: food.busy, fontSize: 15, fontWeight: weight.black },
});
