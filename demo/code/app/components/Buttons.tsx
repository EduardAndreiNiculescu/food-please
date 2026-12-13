import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  type GestureResponderEvent,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { colors, radius, weight } from '../theme';

type ButtonProps = {
  label: string;
  onPress?: (e: GestureResponderEvent) => void;
  style?: StyleProp<ViewStyle>;
};

export function PrimaryButton({ label, onPress, style }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles.primary, pressed && styles.pressed, style]}
    >
      <Text style={styles.primaryLabel}>{label}</Text>
    </Pressable>
  );
}

export function OutlineButton({ label, onPress, style }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles.outline, pressed && styles.pressed, style]}
    >
      <Text style={styles.outlineLabel}>{label}</Text>
    </Pressable>
  );
}

type LinkProps = {
  prefix?: string;
  label: string;
  onPress?: () => void;
  prefixStyle?: StyleProp<TextStyle>;
};

// "Already have an account? Log in" style line: muted prefix, pink bold action.
export function LinkLine({ prefix, label, onPress, prefixStyle }: LinkProps) {
  return (
    <Text style={styles.linkLine} accessibilityRole="link" onPress={onPress}>
      {prefix ? <Text style={[styles.linkPrefix, prefixStyle]}>{prefix} </Text> : null}
      <Text style={styles.linkAction}>{label}</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 44,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  primary: { backgroundColor: colors.accentPink },
  outline: {
    borderWidth: 1,
    borderColor: colors.accentPink,
    backgroundColor: colors.background,
  },
  pressed: { opacity: 0.8 },
  primaryLabel: { color: colors.onAccent, fontSize: 16, fontWeight: weight.heavy },
  outlineLabel: { color: colors.textMuted, fontSize: 16, fontWeight: weight.heavy },
  linkLine: { textAlign: 'center', fontSize: 15 },
  linkPrefix: { color: colors.textMuted, fontWeight: '500' },
  linkAction: { color: colors.accentPink, fontWeight: weight.black },
});
