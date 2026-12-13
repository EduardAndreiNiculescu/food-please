// Componentele mici ale tab-ului FOOD, în stilul Nibiru: negru, roz, litere grele.
import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../components/Icon';
import { CATEGORY_GLYPHS } from '../shared/icons';
import type { Category, LoadLevel } from '../shared/types';
import { colors, food, radius, weight } from '../theme';
import { useFood } from './store';
import { STRINGS, type Strings } from './strings';

export function useT(): Strings {
  return STRINGS[useFood((s) => s.lang)];
}

/** Text care crește cu setările de accesibilitate, dar plafonat ca să nu spargă cardurile. */
export function T(props: TextProps) {
  return <Text maxFontSizeMultiplier={1.3} {...props} />;
}

export const LEVEL_COLOR: Record<LoadLevel, string> = { free: food.free, moderate: food.moderate, busy: food.busy };

export function PressableScale({
  children,
  onPress,
  onLongPress,
  style,
  outerStyle,
  disabled,
  accessibilityLabel,
  scaleTo = 0.97,
}: {
  children: ReactNode;
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Stilul zonei atinse (de exemplu poziționare absolută peste o poză). */
  outerStyle?: StyleProp<ViewStyle>;
  disabled?: boolean;
  accessibilityLabel?: string;
  scaleTo?: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 4 }).start();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      style={outerStyle}
    >
      <Animated.View style={[style, { transform: [{ scale }] }, disabled && styles.disabled]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Glyph({ category, size = 24, color = colors.textPrimary }: { category: Category; size?: number; color?: string }) {
  const g = CATEGORY_GLYPHS[category];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {g.d.map((d) => (
        <Path key={d} d={d} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
      {g.dots?.map(([cx, cy, r]) => <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={color} />)}
    </Svg>
  );
}

export function VendorTile({ category, color, size = 52 }: { category: Category; color: string; size?: number }) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: `${color}1F`, borderColor: `${color}55` }]}>
      <Glyph category={category} size={size * 0.55} color={color} />
    </View>
  );
}

/**
 * Poza unui stand sau produs. Sub ea stă mereu iconița categoriei: o vezi cât se încarcă poza
 * și rămâne dacă nu e internet. Poza apare cu un fade scurt și se ține în cache pe disc.
 */
export function PhotoTile({
  uri,
  category,
  color = colors.accentPink,
  glyphSize = 28,
  style,
  children,
}: {
  uri: string | null;
  category?: Category;
  color?: string;
  glyphSize?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const fade = useRef(new Animated.Value(0)).current;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    fade.setValue(0);
  }, [uri, fade]);
  return (
    <View style={[styles.photo, { backgroundColor: `${color}1F` }, style]}>
      {category ? <Glyph category={category} size={glyphSize} color={color} /> : null}
      {uri && !failed ? (
        <Animated.Image
          source={{ uri, cache: 'force-cache' }}
          resizeMode="cover"
          style={[StyleSheet.absoluteFill, { opacity: fade }]}
          onLoad={() => Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start()}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : null}
      {children}
    </View>
  );
}

/** Umbra de jos peste o poză, ca textul alb să se citească. */
export function Scrim({ from = 0.25, strength = 0.88 }: { from?: number; strength?: number }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.28} />
          <Stop offset={from} stopColor="#000000" stopOpacity={0} />
          <Stop offset="0.55" stopColor="#000000" stopOpacity={0.12} />
          <Stop offset="1" stopColor="#000000" stopOpacity={strength} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#scrim)" />
    </Svg>
  );
}

/** Fundal de sticlă închisă pentru butoane și etichete puse peste poze. */
export function Glass({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.glass, style]}>{children}</View>;
}

export function EtaBadge({ min, level, size = 'md', onPhoto }: { min: number; level: LoadLevel; size?: 'sm' | 'md' | 'lg'; onPhoto?: boolean }) {
  const c = LEVEL_COLOR[level];
  const big = size === 'lg';
  return (
    <View style={[styles.eta, big && styles.etaLg, { borderColor: `${c}55`, backgroundColor: onPhoto ? 'rgba(0,0,0,0.62)' : `${c}14` }]}>
      <View style={[styles.etaDot, { backgroundColor: c, shadowColor: c }]} />
      <T style={[styles.etaText, size === 'sm' && styles.etaTextSm, big && styles.etaTextLg, { color: c }]}>~{min} min</T>
    </View>
  );
}

export function Pill({ label, tone = 'pink', icon }: { label: string; tone?: 'pink' | 'gold' | 'muted' | 'green' | 'red'; icon?: IconName }) {
  const c = tone === 'pink' ? colors.accentPink : tone === 'gold' ? colors.accentGold : tone === 'green' ? food.free : tone === 'red' ? food.busy : colors.textMuted;
  return (
    <View style={[styles.pill, { borderColor: `${c}66`, backgroundColor: `${c}1A` }]}>
      {icon ? <Icon name={icon} size={12} color={c} strokeWidth={2.4} /> : null}
      <T style={[styles.pillText, { color: c }]}>{label}</T>
    </View>
  );
}

export function ScreenHeader({ title, onBack, right, subtitle }: { title?: string; subtitle?: string; onBack?: () => void; right?: ReactNode }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
      {onBack ? (
        <PressableScale onPress={onBack} accessibilityLabel={t.back} style={styles.roundBtn}>
          <Icon name="back" size={20} />
        </PressableScale>
      ) : (
        <View style={styles.roundSpacer} />
      )}
      <View style={styles.headerTitles}>
        {title ? (
          <T style={styles.headerTitle} numberOfLines={1}>
            {title}
          </T>
        ) : null}
        {subtitle ? (
          <T style={styles.headerSub} numberOfLines={1}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {right ?? <View style={styles.roundSpacer} />}
    </View>
  );
}

export function RoundButton({ icon, onPress, label, active }: { icon: IconName; onPress: () => void; label: string; active?: boolean }) {
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} style={[styles.roundBtn, active && styles.roundBtnActive]}>
      <Icon name={icon} size={18} color={active ? colors.onAccent : colors.textPrimary} />
    </PressableScale>
  );
}

export function PrimaryCTA({ label, onPress, icon, busy, disabled, sub }: { label: string; onPress: () => void; icon?: IconName; busy?: boolean; disabled?: boolean; sub?: string }) {
  return (
    <PressableScale onPress={onPress} disabled={disabled || busy} style={styles.cta} accessibilityLabel={label}>
      {busy ? <Spinner /> : icon ? <Icon name={icon} size={20} color={colors.onAccent} strokeWidth={2.4} /> : null}
      <T style={styles.ctaText}>{label}</T>
      {sub ? <T style={styles.ctaSub}>{sub}</T> : null}
    </PressableScale>
  );
}

export function Spinner({ color = colors.onAccent, size = 18 }: { color?: string; size?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 3a9 9 0 1 0 9 9" stroke={color} strokeWidth={3} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

export function QtyStepper({ value, onChange, min = 0, compact }: { value: number; onChange: (v: number) => void; min?: number; compact?: boolean }) {
  return (
    <View style={[styles.stepper, compact && styles.stepperCompact]}>
      <PressableScale onPress={() => onChange(Math.max(min, value - 1))} disabled={value <= min} style={styles.stepBtn} accessibilityLabel="Minus">
        <Icon name="minus" size={compact ? 16 : 20} />
      </PressableScale>
      <T style={[styles.stepValue, compact && styles.stepValueCompact]}>{value}</T>
      <PressableScale onPress={() => onChange(Math.min(10, value + 1))} disabled={value >= 10} style={styles.stepBtn} accessibilityLabel="Plus">
        <Icon name="plus" size={compact ? 16 : 20} />
      </PressableScale>
    </View>
  );
}

/** Bara colorată: cât din calorii vin din proteine, carbohidrați și grăsimi. */
export function MacroBar({ protein, carbs, fat, height = 6, style }: { protein: number; carbs: number; fat: number; height?: number; style?: StyleProp<ViewStyle> }) {
  const kp = protein * 4;
  const kc = carbs * 4;
  const kf = fat * 9;
  const total = Math.max(1, kp + kc + kf);
  const gap = height >= 6 ? 2 : 1;
  return (
    <View style={[styles.macro, { height, borderRadius: height, gap }, style]}>
      <View style={{ flex: kp / total, backgroundColor: MACRO_COLORS.protein }} />
      <View style={{ flex: kc / total, backgroundColor: MACRO_COLORS.carbs }} />
      <View style={{ flex: kf / total, backgroundColor: MACRO_COLORS.fat }} />
    </View>
  );
}

export const MACRO_COLORS = { protein: '#FF94CA', carbs: '#FFD66B', fat: '#9B7BFF' };

/** Caloriile mari, bara colorată și gramele dedesubt. Pe produs și pe toată comanda. */
export function MacroBreakdown({ kcal, protein, carbs, fat, caption }: { kcal: number; protein: number; carbs: number; fat: number; caption?: string }) {
  const t = useT();
  const cols = [
    { label: t.protein, grams: protein, color: MACRO_COLORS.protein },
    { label: t.carbs, grams: carbs, color: MACRO_COLORS.carbs },
    { label: t.fat, grams: fat, color: MACRO_COLORS.fat },
  ];
  return (
    <View style={styles.mb}>
      <View style={styles.mbTop}>
        <T style={styles.mbKcal}>{Math.round(kcal)}</T>
        <T style={styles.mbUnit}>kcal</T>
        {caption ? <T style={styles.mbCaption}>{caption}</T> : null}
      </View>
      <MacroBar protein={protein} carbs={carbs} fat={fat} height={10} />
      <View style={styles.mbLegend}>
        {cols.map((c) => (
          <View key={c.label} style={styles.mbCol}>
            <View style={styles.mbColTop}>
              <View style={[styles.mbDot, { backgroundColor: c.color }]} />
              <T style={styles.mbGrams}>{Math.round(c.grams)} g</T>
            </View>
            <T style={styles.mbLabel}>{c.label}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Un număr care se rostogolește când se schimbă, ca pe tabela de plecări din aeroport:
 * cifra nouă vine de jos când crește timpul de așteptare și de sus când scade.
 */
export function RollingNumber({ value, style, height, align = 'right' }: { value: number; style?: StyleProp<TextStyle>; height: number; align?: 'left' | 'right' }) {
  const [cur, setCur] = useState(value);
  const [prev, setPrev] = useState<number | null>(null);
  const dir = useRef(1);
  const anim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (value === cur) return;
    dir.current = value > cur ? 1 : -1;
    setPrev(cur);
    setCur(value);
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (finished) setPrev(null);
    });
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = dir.current * height;
  const inY = anim.interpolate({ inputRange: [0, 1], outputRange: [d, 0] });
  const outY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -d] });
  const side = align === 'right' ? { right: 0 } : { left: 0 };
  return (
    <View style={[styles.roll, { height, alignItems: align === 'right' ? 'flex-end' : 'flex-start' }]}>
      {prev !== null ? (
        <Animated.Text maxFontSizeMultiplier={1.2} style={[style, styles.rollPrev, side, { transform: [{ translateY: outY }] }]}>
          {prev}
        </Animated.Text>
      ) : null}
      <Animated.Text maxFontSizeMultiplier={1.2} style={[style, { transform: [{ translateY: prev !== null ? inY : 0 }] }]}>
        {cur}
      </Animated.Text>
    </View>
  );
}

/** Punctul verde care pulsează lângă „LIVE”. */
export function LiveDot({ color = food.free }: { color?: string }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(500),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [pulse]);
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });
  return (
    <View style={styles.liveDotWrap}>
      <Animated.View style={[styles.liveDot, { backgroundColor: color, opacity, transform: [{ scale }] }]} />
      <View style={[styles.liveDot, { backgroundColor: color }]} />
    </View>
  );
}

export function Hairline({ inset = 0 }: { inset?: number }) {
  return <View style={[styles.hairline, { marginLeft: inset }]} />;
}

/** Glisează ca să deschizi: nu se deschide lockerul dintr-o atingere întâmplătoare. */
export function SlideToOpen({ label, onComplete, busy, done, doneLabel }: { label: string; onComplete: () => void; busy?: boolean; done?: boolean; doneLabel?: string }) {
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const knob = 56;
  const max = Math.max(0, width - knob - 8);
  const maxRef = useRef(max);
  maxRef.current = max;
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 4,
      onPanResponderMove: (_e, g) => x.setValue(Math.max(0, Math.min(maxRef.current, g.dx))),
      onPanResponderRelease: (_e, g) => {
        if (g.dx >= maxRef.current * 0.85) {
          Animated.timing(x, { toValue: maxRef.current, duration: 120, useNativeDriver: true }).start(() => completeRef.current());
        } else {
          Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
        }
      },
    }),
  ).current;

  useEffect(() => {
    if (!busy && !done) Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
  }, [busy, done, x]);

  const fade = x.interpolate({ inputRange: [0, Math.max(1, max * 0.6)], outputRange: [1, 0], extrapolate: 'clamp' });
  if (done) {
    return (
      <View style={[styles.slide, styles.slideDone]}>
        <Icon name="check" size={22} color={colors.onAccent} strokeWidth={2.6} />
        <T style={styles.slideDoneText}>{doneLabel}</T>
      </View>
    );
  }
  return (
    <View style={styles.slide} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.Text maxFontSizeMultiplier={1.2} style={[styles.slideLabel, { opacity: fade }]}>
        {label}
      </Animated.Text>
      <Animated.View {...pan.panHandlers} style={[styles.knob, { transform: [{ translateX: x }] }]}>
        {busy ? <Spinner /> : <Icon name="unlock" size={24} color={colors.onAccent} strokeWidth={2.4} />}
      </Animated.View>
    </View>
  );
}

export function Skeleton({ height = 96, style }: { height?: number; style?: StyleProp<ViewStyle> }) {
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [pulse]);
  return <Animated.View style={[styles.skeleton, { height, opacity: pulse }, style]} />;
}

export function EmptyState({ icon, title, hint, action }: { icon: IconName; title: string; hint?: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={26} color={colors.accentPink} />
      </View>
      <T style={styles.emptyTitle}>{title}</T>
      {hint ? <T style={styles.emptyHint}>{hint}</T> : null}
      {action}
    </View>
  );
}

/**
 * Apare doar când chiar n-avem rețea de câteva secunde. Fără server, aplicația merge mai departe
 * cu datele salvate pe telefon, fără să anunțe nimic.
 */
export function ConnectionBanner() {
  const connection = useFood((s) => s.connection);
  const mock = useFood((s) => s.mock);
  const t = useT();
  const [show, setShow] = useState(false);
  const down = connection === 'offline' && !mock;
  useEffect(() => {
    if (!down) {
      setShow(false);
      return;
    }
    const timer = setTimeout(() => setShow(true), 4000);
    return () => clearTimeout(timer);
  }, [down]);
  if (!show) return null;
  return (
    <View style={styles.banner}>
      <Icon name="wifi" size={14} color={colors.textMuted} />
      <T style={styles.bannerText}>{t.offline}</T>
    </View>
  );
}

/** Mesajele scurte de sus (erori, confirmări). */
export function ToastHost() {
  const toast = useFood((s) => s.toast);
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(-120)).current;
  const [shown, setShown] = useState(toast);
  useEffect(() => {
    if (!toast) return;
    setShown(toast);
    Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
    const t = setTimeout(() => Animated.timing(y, { toValue: -120, duration: 220, useNativeDriver: true }).start(), toast.tone === 'error' ? 4200 : 2600);
    return () => clearTimeout(t);
  }, [toast, y]);
  if (!shown) return null;
  const c = shown.tone === 'error' ? food.busy : shown.tone === 'ok' ? food.free : colors.accentPink;
  return (
    <Animated.View pointerEvents="none" style={[styles.toast, { top: insets.top + 8, transform: [{ translateY: y }] }]}>
      <Icon name={shown.tone === 'error' ? 'warn' : shown.tone === 'ok' ? 'check' : 'info'} size={18} color={c} />
      <T style={styles.toastText} numberOfLines={3}>
        {shown.text}
      </T>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.45 },
  tile: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  photo: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  glass: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.58)' },
  eta: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, height: 26, borderRadius: radius.pill, borderWidth: 1, alignSelf: 'flex-start' },
  etaLg: { height: 34, paddingHorizontal: 12 },
  etaDot: { width: 7, height: 7, borderRadius: 4, shadowOpacity: 0.9, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
  etaText: { fontSize: 14, fontWeight: weight.black, fontVariant: ['tabular-nums'] },
  etaTextSm: { fontSize: 13 },
  etaTextLg: { fontSize: 17 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 22, paddingHorizontal: 8, borderRadius: radius.pill, borderWidth: 1, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, fontWeight: weight.black, letterSpacing: 0.6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 8, backgroundColor: colors.background },
  headerTitles: { flex: 1, alignItems: 'center' },
  headerTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: weight.black },
  headerSub: { color: colors.textMuted, fontSize: 12, fontWeight: weight.bold, marginTop: 1 },
  roundBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center' },
  roundBtnActive: { backgroundColor: colors.accentPink, borderColor: colors.accentPink },
  roundSpacer: { width: 40, height: 40 },
  cta: { height: 56, borderRadius: radius.pill, backgroundColor: colors.accentPink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 22 },
  ctaText: { color: colors.onAccent, fontSize: 17, fontWeight: weight.black },
  ctaSub: { color: colors.onAccent, fontSize: 15, fontWeight: weight.heavy, opacity: 0.7, marginLeft: 'auto' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.outline, height: 48 },
  stepperCompact: { height: 36 },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 26, textAlign: 'center', color: colors.textPrimary, fontSize: 18, fontWeight: weight.black, fontVariant: ['tabular-nums'] },
  stepValueCompact: { fontSize: 15, minWidth: 18 },
  macro: { flexDirection: 'row', overflow: 'hidden' },
  mb: { gap: 12 },
  mbTop: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  mbKcal: { color: colors.textPrimary, fontSize: 34, fontWeight: weight.heavy, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  mbUnit: { color: colors.textMuted, fontSize: 15, fontWeight: weight.bold },
  mbCaption: { color: colors.textDim, fontSize: 13, fontWeight: '600', marginLeft: 4 },
  mbLegend: { flexDirection: 'row' },
  mbCol: { flex: 1, gap: 2 },
  mbColTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mbDot: { width: 8, height: 8, borderRadius: 4 },
  mbGrams: { color: colors.textPrimary, fontSize: 16, fontWeight: weight.bold, fontVariant: ['tabular-nums'] },
  mbLabel: { color: colors.textDim, fontSize: 13, fontWeight: '600', marginLeft: 14 },
  roll: { overflow: 'hidden', justifyContent: 'flex-start' },
  rollPrev: { position: 'absolute', top: 0 },
  liveDotWrap: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  liveDot: { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: '#262626' },
  slide: { height: 64, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.accentPink, justifyContent: 'center', padding: 4 },
  slideLabel: { position: 'absolute', alignSelf: 'center', color: colors.textPrimary, fontSize: 16, fontWeight: weight.black, letterSpacing: 0.3 },
  knob: { width: 56, height: 54, borderRadius: 28, backgroundColor: colors.accentPink, alignItems: 'center', justifyContent: 'center' },
  slideDone: { backgroundColor: colors.accentPink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  slideDoneText: { color: colors.onAccent, fontSize: 17, fontWeight: weight.black },
  skeleton: { borderRadius: radius.card, backgroundColor: colors.surfaceRaised },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: weight.black, textAlign: 'center' },
  emptyHint: { color: colors.textMuted, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, height: 26, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
  bannerText: { color: colors.textMuted, fontSize: 12, fontWeight: weight.bold },
  toast: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#1C1C1F',
    borderWidth: 1,
    borderColor: colors.outlineStrong,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
  toastText: { flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: weight.heavy },
});
