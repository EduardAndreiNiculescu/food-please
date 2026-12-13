import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, TAB_BAR_CONTENT_HEIGHT, weight } from '../theme';
import { useFood } from '../food/store';
import { shellStrings } from '../i18n';
import type { TabKey } from '../types';
import { Icon, type IconName } from './Icon';

const TABS: { key: TabKey; icon: IconName }[] = [
  { key: 'home', icon: 'home' },
  { key: 'events', icon: 'ticket' },
  { key: 'food', icon: 'food' },
  { key: 'map', icon: 'pin' },
  { key: 'calendar', icon: 'calendar' },
  { key: 'profile', icon: 'user' },
];

type Props = { active: TabKey; onChange: (tab: TabKey) => void; badges?: Partial<Record<TabKey, boolean>> };

export function BottomTabBar({ active, onChange, badges }: Props) {
  const insets = useSafeAreaInsets();
  const labels = shellStrings[useFood((s) => s.lang)].tabs;
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) + 10 }]}
    >
      {TABS.map((tab) => {
        const selected = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={labels[tab.key]}
            accessibilityState={{ selected }}
            hitSlop={8}
            onPress={() => onChange(tab.key)}
            style={[styles.item, selected && styles.itemActive]}
          >
            <Icon
              name={tab.icon}
              size={24}
              color={selected ? colors.onAccent : colors.textPrimary}
            />
            {selected ? (
              <Text style={styles.label} maxFontSizeMultiplier={1.1}>
                {labels[tab.key]}
              </Text>
            ) : null}
            {badges?.[tab.key] && !selected ? <View style={styles.badge} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outline,
  },
  item: {
    height: TAB_BAR_CONTENT_HEIGHT,
    minWidth: 32,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  itemActive: {
    backgroundColor: colors.accentPink,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
  },
  label: {
    color: colors.onAccent,
    fontSize: 15,
    fontWeight: weight.black,
    letterSpacing: 0.6,
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: -2,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.accentPink,
    borderWidth: 2,
    borderColor: colors.background,
  },
});
