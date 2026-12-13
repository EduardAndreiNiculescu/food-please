import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import type { TabKey } from '../types';
import { BottomTabBar } from './BottomTabBar';

type Props = {
  active: TabKey;
  onTabChange: (tab: TabKey) => void;
  // Map is full bleed: it handles the top inset itself.
  fullBleed?: boolean;
  badges?: Partial<Record<TabKey, boolean>>;
  /** Ce stă lipit deasupra barei de taburi (comanda activă, ca un mini-player). */
  accessory?: ReactNode;
  children: ReactNode;
};

export function AppShell({ active, onTabChange, fullBleed = false, badges, accessory, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <View style={[styles.body, { paddingTop: fullBleed ? 0 : insets.top }]}>{children}</View>
      {accessory}
      <BottomTabBar active={active} onChange={onTabChange} badges={badges} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, overflow: 'hidden' },
});
