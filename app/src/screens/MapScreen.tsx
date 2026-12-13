import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { MAP_BACKGROUND, MapArt, MapPin } from '../components/MapArt';
import { Segmented } from '../components/Segmented';
import { vendorPhoto } from '../shared/photos';
import { EtaBadge, Glyph, PhotoTile, PressableScale, T, useT } from '../food/ui';
import { useFood } from '../food/store';
import type { RootStackParamList } from '../navigation';
import { LOCKER_ZONE } from '../shared/seed';
import { CATEGORY_LABELS, type VendorLive } from '../shared/types';
import { shellStrings } from '../i18n';
import { colors, radius, weight } from '../theme';

type MapMode = '3d' | '2d';

const MODES = [
  { value: '3d', label: '3D' },
  { value: '2d', label: '2D' },
] as const;

const LAYER_TOP = 40;
const MIN_ZOOM = 0.86;
/** Poziția de start: în 3D intră în cadru toate standurile și lockerele. */
const HOME = { '3d': { x: 44, y: 24, z: 0.86 }, '2d': { x: 0, y: 0, z: 1 } };
const MAX_ZOOM = 3;
/** Pinul standului: capul rotund și vârful de sub el. */
const PIN = 40;
const TIP = 8;

const MapLayerArt = memo(MapArt);

/**
 * Din coordonatele hărții (384 x 700, ca MapArt) în coordonate pe ecran, inclusiv înclinarea 3D
 * (perspective 900, rotateX 38°, scale 1.55, în jurul centrului stratului). Pinii stau drepți.
 */
function project(x: number, y: number, w: number, h: number, tilted: boolean) {
  const hl = h - LAYER_TOP;
  const s = Math.max(w / 384, hl / 700);
  const px = (w - 384 * s) / 2 + x * s;
  const py = LAYER_TOP + (hl - 700 * s) / 2 + y * s;
  if (!tilted) return { x: px, y: py };
  const cx = w / 2;
  const cy = LAYER_TOP + hl / 2;
  const k = 1.55;
  const th = (38 * Math.PI) / 180;
  const X = px - cx;
  const Y = py - cy;
  const f = 900 / (900 - k * Y * Math.sin(th));
  return { x: cx + k * X * f, y: cy + k * Y * Math.cos(th) * f };
}

type Pt = { x: number; y: number };
type Touch = { pageX: number; pageY: number };
const distance = (a: Touch, b: Touch) => Math.max(1, Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY));
const middle = (a: Touch, b: Touch): Pt => ({ x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2 });
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Harta se mută cu un deget și se mărește cu două. Totul e o transformare 2D peste scena hărții
 * (pe ecran: C + (p − C) · zoom + pan, C fiind centrul), iar pinii se micșorează invers, ca să rămână de aceeași mărime.
 */
function useMapCamera(size: { w: number; h: number }) {
  const panX = useRef(new Animated.Value(0)).current;
  const panY = useRef(new Animated.Value(0)).current;
  const zoom = useRef(new Animated.Value(1)).current;
  const inverse = useRef(Animated.divide(1, zoom)).current;
  const cur = useRef({ x: 0, y: 0, z: 1 });
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const origin = useRef<Pt>({ x: 0, y: 0 });

  useEffect(() => {
    const a = panX.addListener(({ value }) => (cur.current.x = value));
    const b = panY.addListener(({ value }) => (cur.current.y = value));
    const c = zoom.addListener(({ value }) => (cur.current.z = value));
    return () => {
      panX.removeListener(a);
      panY.removeListener(b);
      zoom.removeListener(c);
    };
  }, [panX, panY, zoom]);

  return useMemo(() => {
    const bounds = (x: number, y: number, z: number): Pt => {
      const { w, h } = sizeRef.current;
      const mx = (w * (z - 1)) / 2 + w * 0.35;
      const my = (h * (z - 1)) / 2 + h * 0.3;
      return { x: clamp(x, -mx, mx), y: clamp(y, -my, my) };
    };
    const set = (x: number, y: number, z: number) => {
      const p = bounds(x, y, z);
      panX.setValue(p.x);
      panY.setValue(p.y);
      zoom.setValue(z);
    };
    const spring = (v: Animated.Value, toValue: number) => Animated.spring(v, { toValue, useNativeDriver: false, friction: 9, tension: 50 });
    const animateTo = (x: number, y: number, z: number) => {
      const zz = clamp(z, MIN_ZOOM, MAX_ZOOM);
      const p = bounds(x, y, zz);
      Animated.parallel([spring(panX, p.x), spring(panY, p.y), spring(zoom, zz)]).start();
    };
    const stop = () => {
      panX.stopAnimation();
      panY.stopAnimation();
      zoom.stopAnimation();
    };

    let base = { x: 0, y: 0, z: 1, touches: 0, d: 1, m: { x: 0, y: 0 } as Pt };
    const begin = (e: GestureResponderEvent) => {
      const t = e.nativeEvent.touches;
      stop();
      base = {
        ...cur.current,
        touches: t.length,
        d: t.length >= 2 ? distance(t[0], t[1]) : 1,
        m: t.length >= 2 ? middle(t[0], t[1]) : { x: t[0]?.pageX ?? 0, y: t[0]?.pageY ?? 0 },
      };
    };
    const responder = PanResponder.create({
      // Atingerile scurte rămân la pini și la hartă; doar mutarea preia harta.
      onMoveShouldSetPanResponderCapture: (_e, g) => g.numberActiveTouches > 1 || Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
      onPanResponderGrant: begin,
      onPanResponderMove: (e) => {
        const t = e.nativeEvent.touches;
        if (t.length !== base.touches) {
          begin(e);
          return;
        }
        if (t.length >= 2) {
          const { w, h } = sizeRef.current;
          const c = { x: origin.current.x + w / 2, y: origin.current.y + h / 2 };
          const m = middle(t[0], t[1]);
          const z = clamp((base.z * distance(t[0], t[1])) / base.d, MIN_ZOOM, MAX_ZOOM);
          const k = z / base.z;
          set(m.x - c.x - (base.m.x - c.x - base.x) * k, m.y - c.y - (base.m.y - c.y - base.y) * k, z);
        } else if (t.length === 1) {
          set(base.x + t[0].pageX - base.m.x, base.y + t[0].pageY - base.m.y, base.z);
        }
      },
      onPanResponderRelease: (_e, g) => {
        const { x, y, z } = cur.current;
        if (base.touches === 1) animateTo(x + g.vx * 160, y + g.vy * 160, z);
        else animateTo(x, y, z);
      },
      onPanResponderTerminate: () => animateTo(cur.current.x, cur.current.y, cur.current.z),
      onPanResponderTerminationRequest: () => false,
    });

    /** Aduce un punct de pe hartă (în coordonate de ecran fără cameră) în locul dorit pe ecran. */
    const centerOn = (p: Pt, target: Pt, z: number) => {
      const { w, h } = sizeRef.current;
      animateTo(target.x - w / 2 - (p.x - w / 2) * z, target.y - h / 2 - (p.y - h / 2) * z, z);
    };

    return { panX, panY, zoom, inverse, responder, animateTo, centerOn, cur, origin };
  }, [panX, panY, zoom, inverse]);
}

export function MapScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [mode, setMode] = useState<MapMode>('3d');
  const [size, setSize] = useState({ w: 0, h: 0 });
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const vendors = useFood((s) => s.vendors);
  const focus = useFood((s) => s.mapFocus);
  const lang = useFood((s) => s.lang);
  const tilted = mode === '3d';
  const focused = vendors.find((v) => v.id === focus) ?? null;
  const camera = useMapCamera(size);
  const tappedHere = useRef(false);
  const setFocus = (id: string | null) => {
    tappedHere.current = true;
    useFood.setState({ mapFocus: id });
  };
  const wc = size.w ? project(167, 460, size.w, size.h, tilted) : null;
  const locker = size.w ? project(LOCKER_ZONE.mapX, LOCKER_ZONE.mapY, size.w, size.h, tilted) : null;

  // La deschidere și la schimbarea 3D/2D, camera merge la poziția de start.
  useEffect(() => {
    if (!size.w || useFood.getState().mapFocus) return;
    const h = HOME[mode];
    camera.animateTo(h.x, h.y, h.z);
  }, [mode, camera, size.w, size.h]);

  // „Vezi pe hartă” din alt ecran: aducem standul în centru. Când apeși pe pin, harta nu se mișcă.
  useEffect(() => {
    const local = tappedHere.current;
    tappedHere.current = false;
    if (local || !focus || !size.w) return;
    const v = useFood.getState().vendors.find((x) => x.id === focus);
    if (!v) return;
    const p = project(v.mapX, v.mapY, size.w, size.h, tilted);
    camera.centerOn(p, { x: size.w / 2, y: size.h * 0.42 }, Math.max(camera.cur.current.z, 1.4));
  }, [focus, size.w, size.h, tilted, camera]);

  const scene = { transform: [{ translateX: camera.panX }, { translateY: camera.panY }, { scale: camera.zoom }] };

  return (
    <View
      ref={rootRef}
      style={styles.root}
      onLayout={(e) => {
        setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
        rootRef.current?.measureInWindow((x, y) => (camera.origin.current = { x, y }));
      }}
      {...camera.responder.panHandlers}
    >
      {/* Scena: harta (înclinată în 3D, plată în 2D) și pinii, mutate și mărite împreună */}
      <Animated.View style={[StyleSheet.absoluteFill, scene]}>
        <Pressable
          style={[styles.mapLayer, tilted && { transform: [{ perspective: 900 }, { rotateX: '38deg' }, { scale: 1.55 }] }]}
          onPress={() => setFocus(null)}
        >
          <MapLayerArt />
        </Pressable>

        {wc ? (
          <Animated.View style={[styles.wc, { left: wc.x - 23, top: wc.y - 58, transform: [{ scale: camera.inverse }] }]} pointerEvents="none">
            <MapPin label="WC" color="#2FB8C4" left={0} top={0} />
          </Animated.View>
        ) : null}

        {locker ? (
          <Animated.View style={[styles.lockerPin, { left: locker.x - 18, top: locker.y - 18, transform: [{ scale: camera.inverse }] }]} pointerEvents="none">
            <Icon name="lock" size={16} color={colors.onAccent} strokeWidth={2.4} />
          </Animated.View>
        ) : null}

        {size.w
          ? vendors.map((v) => {
              const p = project(v.mapX, v.mapY, size.w, size.h, tilted);
              return <FoodPin key={v.id} vendor={v} x={p.x} y={p.y} focused={v.id === focus} inverse={camera.inverse} onPress={() => setFocus(v.id)} />;
            })
          : null}
      </Animated.View>

      {/* Cerul de noapte, sus */}
      <View style={styles.skyFade} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={MAP_BACKGROUND} stopOpacity={1} />
              <Stop offset="1" stopColor={MAP_BACKGROUND} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sky)" />
        </Svg>
      </View>

      {/* Banda mov de jos */}
      <View style={styles.footer} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="foot" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.mapPurple} stopOpacity={0} />
              <Stop offset="0.45" stopColor={colors.mapPurple} stopOpacity={1} />
              <Stop offset="1" stopColor={colors.mapPurple} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#foot)" />
        </Svg>
      </View>

      <View style={[styles.toggle, { top: insets.top + 12 }]}>
        <Segmented options={MODES} value={mode} onChange={setMode} size="medium" />
      </View>

      {focused ? (
        <View style={styles.card}>
          <PhotoTile uri={vendorPhoto(focused.id, 'thumb')} category={focused.category} color={focused.color} glyphSize={26} style={styles.cardPhoto} />
          <View style={styles.cardBody}>
            <T style={styles.cardName} numberOfLines={1}>
              {focused.name}
            </T>
            <T style={styles.cardMeta} numberOfLines={1}>
              {CATEGORY_LABELS[focused.category][lang]}
            </T>
            {focused.available ? <EtaBadge min={focused.etaMin} level={focused.level} size="sm" /> : <T style={styles.cardMeta}>{focused.full ? t.limitReached : t.closed}</T>}
          </View>
          <PressableScale onPress={() => nav.navigate('Vendor', { id: focused.id })} style={styles.cardCta} accessibilityLabel={t.mapCta}>
            <T style={styles.cardCtaText}>{t.mapCta}</T>
          </PressableScale>
        </View>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shellStrings[lang].recenter}
            style={styles.recenter}
            onPress={() => {
              setMode('3d');
              camera.animateTo(HOME['3d'].x, HOME['3d'].y, HOME['3d'].z);
            }}
          >
            <Icon name="ring" size={22} color={colors.accentPink} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t.title} style={styles.explore} onPress={() => useFood.getState().setTab('food')}>
            <Icon name="food" size={18} color={colors.onAccent} />
            <Text style={styles.exploreLabel}>{t.title}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

/**
 * Pinul unui stand. Vârful lui stă fix pe punctul de pe hartă: pinul selectat crește din vârf,
 * iar eticheta cu numele stă dedesubt fără să-l împingă în lateral.
 */
const FoodPin = memo(function FoodPin({
  vendor: v,
  x,
  y,
  focused,
  inverse,
  onPress,
}: {
  vendor: VendorLive;
  x: number;
  y: number;
  focused: boolean;
  inverse: ReturnType<typeof Animated.divide>;
  onPress: () => void;
}) {
  const scale = useMemo(() => (focused ? Animated.multiply(inverse, 1.18) : inverse), [focused, inverse]);
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.pin, { left: x - PIN / 2, top: y - PIN - TIP, zIndex: focused ? 10 : 1, transform: [{ scale }] }]}
    >
      <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={v.name} style={styles.pinHit}>
        {focused ? <View style={[styles.pinRing, { borderColor: v.color }]} /> : null}
        <View style={[styles.pinHead, { backgroundColor: focused ? v.color : '#15151a', borderColor: v.color }]}>
          <Glyph category={v.category} size={PIN * 0.56} color={focused ? colors.onAccent : v.color} />
        </View>
        <Svg width={14} height={TIP + 1} viewBox="0 0 14 9" style={styles.pinTip}>
          <Path d="M0 0h14L7 9z" fill={v.color} />
        </Svg>
      </Pressable>
      {focused ? (
        <View style={styles.pinLabelWrap} pointerEvents="none">
          <View style={styles.pinLabel}>
            <Text style={styles.pinLabelText} numberOfLines={1}>
              {v.name}
            </Text>
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: MAP_BACKGROUND, overflow: 'hidden' },
  mapLayer: { ...StyleSheet.absoluteFill, top: LAYER_TOP },
  skyFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 130 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 96 },
  toggle: { position: 'absolute', left: 12 },
  wc: { position: 'absolute', width: 46, height: 58, transformOrigin: 'bottom' },
  pin: { position: 'absolute', width: PIN, height: PIN + TIP, alignItems: 'center', transformOrigin: 'bottom' },
  pinHit: { alignItems: 'center' },
  pinRing: { position: 'absolute', top: -7, left: -7, width: PIN + 14, height: PIN + 14, borderRadius: (PIN + 14) / 2, borderWidth: 2, opacity: 0.45 },
  pinHead: {
    width: PIN,
    height: PIN,
    borderRadius: PIN / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  pinTip: { marginTop: -1 },
  pinLabelWrap: { position: 'absolute', top: PIN + TIP + 4, left: -80, width: PIN + 160, alignItems: 'center' },
  pinLabel: { paddingHorizontal: 8, height: 22, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center' },
  pinLabelText: { color: colors.textPrimary, fontSize: 12, fontWeight: weight.black },
  lockerPin: { position: 'absolute', width: 36, height: 36, borderRadius: 10, backgroundColor: colors.accentPink, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  recenter: {
    position: 'absolute',
    right: 14,
    bottom: 84,
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(22,22,26,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  explore: {
    position: 'absolute',
    right: 12,
    bottom: 14,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.accentPink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exploreLabel: { color: colors.onAccent, fontSize: 16, fontWeight: weight.black },
  card: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 22,
    backgroundColor: 'rgba(17,17,17,0.96)',
    borderWidth: 1,
    borderColor: colors.outline,
  },
  cardBody: { flex: 1, gap: 4 },
  cardPhoto: { width: 64, height: 64, borderRadius: 16 },
  cardName: { color: colors.textPrimary, fontSize: 17, fontWeight: weight.black },
  cardMeta: { color: colors.textMuted, fontSize: 13, fontWeight: weight.bold },
  cardCta: { height: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.accentPink, justifyContent: 'center' },
  cardCtaText: { color: colors.onAccent, fontSize: 14, fontWeight: weight.black },
});
