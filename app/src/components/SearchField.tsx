import React from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, weight } from '../theme';
import { useFood } from '../food/store';
import { shellStrings } from '../i18n';
import { Icon } from './Icon';

type Props = {
  placeholder: string;
  variant?: 'compact' | 'large';
  style?: StyleProp<ViewStyle>;
  value?: string;
  onChangeText?: (text: string) => void;
  onFocus?: () => void;
};

export function SearchField({ placeholder, variant = 'compact', style, value, onChangeText, onFocus }: Props) {
  const clear = shellStrings[useFood((s) => s.lang)].clear;
  const large = variant === 'large';
  return (
    <View style={[styles.box, large ? styles.boxLarge : styles.boxCompact, style]}>
      <Icon name="search" size={large ? 22 : 18} color={large ? colors.textMuted : colors.textPrimary} />
      <TextInput
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        numberOfLines={1}
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        returnKeyType="search"
        autoCorrect={false}
        maxFontSizeMultiplier={1.2}
        style={[styles.input, large ? styles.inputLarge : styles.inputCompact]}
      />
      {value && onChangeText ? (
        <Pressable accessibilityRole="button" accessibilityLabel={clear} hitSlop={10} onPress={() => onChangeText('')}>
          <Icon name="close" size={16} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  boxCompact: {
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surfaceAlt,
  },
  boxLarge: {
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: 14,
  },
  input: { flex: 1, minWidth: 0, color: colors.textPrimary, padding: 0 },
  inputCompact: { fontSize: 14, fontWeight: '600' },
  inputLarge: { fontSize: 18, fontWeight: weight.heavy },
});
