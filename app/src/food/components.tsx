// Rândurile standurilor (tabela cu timpi), cardul PROMOVAT, bara coșului și bara comenzii active.
import React, { memo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { vendorPhoto } from '../shared/photos';
import { CATEGORY_LABELS, type VendorLive } from '../shared/types';
import { colors, food, weight } from '../theme';
import { formatLei, hhmm, mins, priceRange } from './format';
import { doorOf, etaAtOf, fractionOf, phaseOf } from './progress';
import { activeOrders, alternativeFor, cartSummary, serverNow, useFood } from './store';
import { LEVEL_COLOR, PhotoTile, PressableScale, RollingNumber, Scrim, T, useT } from './ui';

type RowProps = { vendor: VendorLive; onPress: () => void };

/** Un rând din tabelă: poza, numele, categoria și prețurile, iar în dreapta minutele de așteptare. */
export const VendorRow = memo(function VendorRow({ vendor: v, onPress }: RowProps) {
  const t = useT();
  const lang = useFood((s) => s.lang);
  const off = !v.available;
  return (
    <PressableScale onPress={onPress} style={styles.row} scaleTo={0.98} accessibilityLabel={off ? v.name : `${v.name}, ${v.etaMin} min`}>
      <PhotoTile uri={vendorPhoto(v.id, 'thumb')} category={v.category} color={off ? colors.textDim : v.color} glyphSize={26} style={[styles.thumb, off && styles.thumbOff]} />
      <View style={styles.rowBody}>
        <T style={[styles.name, off && styles.nameOff]} numberOfLines={1}>
          {v.name}
        </T>
        <T style={styles.meta} numberOfLines={1}>
          {CATEGORY_LABELS[v.category][lang]} · {priceRange(v.priceMin, v.priceMax)}
        </T>
      </View>
      {v.full ? (
        <View style={styles.fullWrap}>
          <T style={styles.fullNum}>
            {v.queue}/{v.maxActive}
          </T>
          <T style={styles.fullText}>{t.limitReached}</T>
        </View>
      ) : off ? (
        <T style={styles.closed} numberOfLines={1}>
          {v.pausedUntil ? `${t.backAt} ${hhmm(v.pausedUntil)}` : t.closed}
        </T>
      ) : (
        <View style={styles.wait}>
          <RollingNumber value={v.etaMin} height={30} style={[styles.waitNum, v.level === 'busy' && styles.waitBusy]} />
          <View style={styles.waitUnitRow}>
            <View style={[styles.waitDot, { backgroundColor: LEVEL_COLOR[v.level] }]} />
            <T style={styles.waitUnit}>min</T>
          </View>
        </View>
      )}
    </PressableScale>
  );
});

/** Standul la limită: de ce nu primește comenzi și unde poți comanda acum. */
export function FullNotice({ vendor: v, onPick }: { vendor: VendorLive; onPick: (id: string) => void }) {
  const t = useT();
  const vendors = useFood((s) => s.vendors);
  const other = alternativeFor(v, vendors);
  return (
    <View style={styles.notice}>
      <View style={styles.noticeTop}>
        <Icon name="clock" size={18} color={colors.accentGold} />
        <T style={styles.noticeTitle}>{t.fullTitle}</T>
        <T style={styles.noticeCount}>
          {v.queue}/{v.maxActive}
        </T>
      </View>
      <T style={styles.noticeBody}>{t.fullBody(v.name)}</T>
      {other ? (
        <PressableScale onPress={() => onPick(other.id)} style={styles.noticeAlt} accessibilityLabel={t.faster(other.name, other.etaMin)}>
          <PhotoTile uri={vendorPhoto(other.id, 'thumb')} category={other.category} color={other.color} glyphSize={18} style={styles.noticePhoto} />
          <T style={styles.noticeAltText}>{t.faster(other.name, other.etaMin)}</T>
          <T style={styles.noticeCta}>{t.fasterCta}</T>
        </PressableScale>
      ) : null}
    </View>
  );
}

/** Standul PROMOVAT: poza mare, numele peste ea și minutele în colț. */
export const PromotedCard = memo(function PromotedCard({ vendor: v, onPress }: RowProps) {
  const t = useT();
  return (
    <PressableScale onPress={onPress} style={styles.promo} scaleTo={0.98} accessibilityLabel={`${t.promoted} ${v.name}`}>
      <PhotoTile uri={vendorPhoto(v.id, 'card')} category={v.category} color={v.color} glyphSize={64} style={styles.promoPhoto}>
        <Scrim from={0.3} strength={0.9} />
        <View style={styles.promoBadge}>
          <T style={styles.promoBadgeText}>{t.promoted}</T>
        </View>
        <View style={styles.promoBottom}>
          <View style={styles.flex}>
            <T style={styles.promoName} numberOfLines={1}>
              {v.name}
            </T>
            <T style={styles.promoTag} numberOfLines={1}>
              {v.tagline}
            </T>
          </View>
          {v.available ? (
            <View style={styles.promoWait}>
              <RollingNumber value={v.etaMin} height={36} style={styles.promoWaitNum} />
              <View style={styles.waitUnitRow}>
                <View style={[styles.waitDot, { backgroundColor: LEVEL_COLOR[v.level] }]} />
                <T style={styles.promoWaitUnit}>min</T>
              </View>
            </View>
          ) : null}
        </View>
      </PhotoTile>
    </PressableScale>
  );
});

/** Bara roz cu coșul, deasupra conținutului. */
export function CartBar({ onPress, bottom }: { onPress: () => void; bottom: number }) {
  const t = useT();
  const cart = useFood((s) => s.cart);
  const menus = useFood((s) => s.menus);
  const { count, total } = cartSummary({ cart, menus });
  if (count === 0) return null;
  return (
    <View style={[styles.cartWrap, { bottom }]} pointerEvents="box-none">
      <PressableScale onPress={onPress} style={styles.cartBar} accessibilityLabel={t.viewCart}>
        <View style={styles.cartCount}>
          <T style={styles.cartCountText}>{count}</T>
        </View>
        <T style={styles.cartTitle}>{t.viewCart}</T>
        <T style={styles.cartTotal}>{formatLei(total)}</T>
      </PressableScale>
    </View>
  );
}

function useTicker(ms: number) {
  const [, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

/**
 * Comanda activă, deasupra barei de taburi, ca un mini-player: o vezi din orice tab.
 * Bara subțire de jos se umple până la ora estimată.
 */
export function ActiveOrderDock({ onPress }: { onPress: (orderId: string) => void }) {
  const t = useT();
  const order = useFood((s) => activeOrders(s.orders)[0]);
  const vendor = useFood((s) => (order ? s.vendors.find((v) => v.id === order.vendorId) : undefined));
  useTicker(1000);
  if (!order) return null;

  const now = serverNow();
  const phase = phaseOf(order);
  const door = doorOf(order);
  const inLocker = phase === 'locker' && door !== null;
  const status = inLocker
    ? t.status.in_locker
    : order.status === 'ready' && door
      ? t.goingTo(door)
      : order.status === 'placed'
        ? t.status.placed
        : t.dockReady(mins(etaAtOf(order) - now));
  const sub = inLocker && order.expiresAt ? t.pickUntil(hhmm(order.expiresAt)) : `${order.vendorName} · ${order.code}`;
  const fraction = fractionOf(order, now);

  return (
    <View style={styles.dockWrap}>
      <PressableScale onPress={() => onPress(order.id)} style={[styles.dock, inLocker && styles.dockLocker]} scaleTo={0.98} accessibilityLabel={`${status}. ${sub}`}>
        <PhotoTile uri={vendorPhoto(order.vendorId, 'thumb')} category={vendor?.category} color={vendor?.color} glyphSize={18} style={styles.dockPhoto} />
        <View style={styles.flex}>
          <T style={styles.dockStatus} numberOfLines={1}>
            {status}
          </T>
          <T style={styles.dockSub} numberOfLines={1}>
            {sub}
          </T>
        </View>
        {inLocker ? (
          <View style={styles.dockDoor}>
            <T style={styles.dockDoorText} adjustsFontSizeToFit numberOfLines={1}>
              {door}
            </T>
          </View>
        ) : (
          <Icon name="chevron" size={18} color={colors.textMuted} />
        )}
        {!inLocker ? (
          <View style={styles.dockTrack}>
            <View style={[styles.dockFill, { width: `${fraction * 100}%` }]} />
          </View>
        ) : null}
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  thumb: { width: 60, height: 60, borderRadius: 14 },
  thumbOff: { opacity: 0.45 },
  rowBody: { flex: 1, gap: 3 },
  name: { color: colors.textPrimary, fontSize: 17, fontWeight: weight.bold, letterSpacing: -0.2 },
  nameOff: { color: colors.textMuted },
  meta: { color: '#8A8A8A', fontSize: 14, fontWeight: '500' },
  closed: { color: colors.textDim, fontSize: 13, fontWeight: '600', maxWidth: 110, textAlign: 'right' },
  fullWrap: { alignItems: 'flex-end', gap: 2 },
  fullNum: { color: colors.accentGold, fontSize: 19, lineHeight: 22, fontWeight: weight.heavy, fontVariant: ['tabular-nums'] },
  fullText: { color: colors.accentGold, fontSize: 12, fontWeight: '600' },
  notice: { gap: 10, padding: 16, borderRadius: 18, backgroundColor: 'rgba(255,214,107,0.08)' },
  noticeTop: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  noticeTitle: { flex: 1, color: colors.accentGold, fontSize: 16, fontWeight: weight.heavy },
  noticeCount: { color: colors.accentGold, fontSize: 18, fontWeight: weight.heavy, fontVariant: ['tabular-nums'] },
  noticeBody: { color: colors.textMuted, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  noticeAlt: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, paddingRight: 14, borderRadius: 14, backgroundColor: '#161616' },
  noticePhoto: { width: 44, height: 44, borderRadius: 10 },
  noticeAltText: { flex: 1, color: colors.textPrimary, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  noticeCta: { color: food.free, fontSize: 15, fontWeight: weight.heavy },
  wait: { width: 54, alignItems: 'flex-end' },
  waitNum: { color: colors.textPrimary, fontSize: 28, lineHeight: 30, fontWeight: weight.heavy, letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  waitBusy: { color: food.busy },
  waitUnitRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  waitDot: { width: 6, height: 6, borderRadius: 3 },
  waitUnit: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  promo: { borderRadius: 20, overflow: 'hidden' },
  promoPhoto: { height: 212 },
  promoBadge: { position: 'absolute', top: 12, left: 12, height: 22, paddingHorizontal: 8, borderRadius: 6, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  promoBadgeText: { color: colors.textPrimary, fontSize: 11, fontWeight: weight.heavy, letterSpacing: 1.2 },
  promoBottom: { position: 'absolute', left: 16, right: 16, bottom: 14, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  promoName: { color: colors.textPrimary, fontSize: 26, fontWeight: weight.heavy, letterSpacing: -0.5 },
  promoTag: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '500', marginTop: 2 },
  promoWait: { alignItems: 'flex-end' },
  promoWaitNum: { color: colors.textPrimary, fontSize: 34, lineHeight: 36, fontWeight: weight.heavy, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  promoWaitUnit: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' },
  cartWrap: { position: 'absolute', left: 14, right: 14 },
  cartBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingLeft: 10,
    paddingRight: 18,
    borderRadius: 18,
    backgroundColor: colors.accentPink,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  cartCount: { minWidth: 34, height: 34, paddingHorizontal: 6, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.88)', alignItems: 'center', justifyContent: 'center' },
  cartCountText: { color: colors.accentPink, fontSize: 16, fontWeight: weight.heavy, fontVariant: ['tabular-nums'] },
  cartTitle: { flex: 1, color: colors.onAccent, fontSize: 16, fontWeight: weight.heavy },
  cartTotal: { color: colors.onAccent, fontSize: 16, fontWeight: weight.heavy, fontVariant: ['tabular-nums'] },
  dockWrap: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 2, backgroundColor: colors.background },
  dock: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 62, paddingLeft: 8, paddingRight: 14, borderRadius: 16, backgroundColor: '#161616', overflow: 'hidden' },
  dockLocker: { backgroundColor: 'rgba(255,148,202,0.14)' },
  dockPhoto: { width: 46, height: 46, borderRadius: 12 },
  dockStatus: { color: colors.textPrimary, fontSize: 16, fontWeight: weight.bold },
  dockSub: { color: colors.textMuted, fontSize: 13, fontWeight: '500', marginTop: 1 },
  dockDoor: { minWidth: 42, height: 42, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.accentPink, alignItems: 'center', justifyContent: 'center' },
  dockDoorText: { color: colors.onAccent, fontSize: 19, fontWeight: weight.heavy, fontVariant: ['tabular-nums'] },
  dockTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.08)' },
  dockFill: { height: 3, backgroundColor: colors.accentPink },
});
