import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FestivalCard } from '../components/FestivalCard';
import { Icon } from '../components/Icon';
import { NibiruMark } from '../components/NibiruMark';
import { SearchField } from '../components/SearchField';
import { festivals, homeSecondFestival } from '../data';
import { useFood } from '../food/store';
import { PhotoTile } from '../food/ui';
import { vendorPhoto } from '../shared/photos';
import { STRINGS } from '../food/strings';
import { shellStrings } from '../i18n';
import { openScreen } from '../navigation';
import { colors, radius, spacing, weight } from '../theme';

function IconButton({ name, label, onPress }: { name: 'bell' | 'cart' | 'user'; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={styles.iconButton}>
      <Icon name={name} size={18} />
    </Pressable>
  );
}

export function HomeScreen() {
  const [promptOpen, setPromptOpen] = useState(true);
  const galaxia = festivals[0];
  const lang = useFood((s) => s.lang);
  const t = STRINGS[lang];
  const s = shellStrings[lang];
  const soon = () => useFood.getState().showToast(s.notInDemo, 'info');

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topRow}>
        <NibiruMark size={32} />
        <SearchField placeholder={s.search} onFocus={() => useFood.getState().setTab('events')} style={styles.search} />
        <IconButton name="bell" label={s.notifications} onPress={() => openScreen('Orders')} />
        <IconButton name="cart" label={s.cart} onPress={() => openScreen('Cart')} />
        <IconButton name="user" label={s.profile} onPress={() => useFood.getState().setTab('profile')} />
      </View>

      {promptOpen ? (
        <View style={styles.prompt}>
          <Icon name="pin" size={20} color={colors.accentPink} />
          <Text style={styles.promptText}>
            {s.locationPrompt}
          </Text>
          <Text style={styles.enable} accessibilityRole="button" onPress={soon}>
            {s.enable}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={s.dismiss}
            hitSlop={10}
            onPress={() => setPromptOpen(false)}
          >
            <Icon name="close" size={16} />
          </Pressable>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.orderFood}
        onPress={() => useFood.getState().setTab('food')}
        style={({ pressed }) => [styles.food, pressed && styles.foodPressed]}
      >
        <View style={styles.foodStack}>
          {['smash-lab', 'forno-450', 'dulce-drop'].map((id, i) => (
            <PhotoTile key={id} uri={vendorPhoto(id, 'thumb')} glyphSize={0} style={[styles.foodPhoto, { marginLeft: i === 0 ? 0 : -16, zIndex: 3 - i }]} />
          ))}
        </View>
        <View style={styles.foodText}>
          <Text style={styles.foodTitle}>{t.orderFood}</Text>
          <Text style={styles.foodHint}>{t.orderFoodHint}</Text>
        </View>
        <Icon name="arrow" size={18} color={colors.accentPink} />
      </Pressable>

      <Text style={styles.heading}>
        <Text style={styles.headingPink}>{s.festivals} </Text>2027
      </Text>
      <Text style={styles.teaser}>
        {s.teaser}
      </Text>

      <View style={styles.cards}>
        <FestivalCard
          title={galaxia.title}
          dates={`${galaxia.dates[lang]} · ${galaxia.venue}`}
          poster={galaxia.poster}
          posterLabel={galaxia.posterLabel}
          pricing={{
            fullPrice: galaxia.fullPrice?.[lang] ?? '',
            nowPrice: galaxia.nowPrice?.[lang] ?? '',
            thenLine: galaxia.thenLine?.[lang] ?? '',
          }}
          onBuy={soon}
        />
        <FestivalCard
          title={homeSecondFestival.title}
          dates={homeSecondFestival.dates[lang]}
          poster={homeSecondFestival.poster}
          posterLabel={homeSecondFestival.posterLabel}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1 },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.accentPink,
    backgroundColor: colors.surfaceAlt,
  },
  promptText: { flex: 1, color: colors.textMuted, fontSize: 14, lineHeight: 19, fontWeight: '500' },
  enable: { color: colors.accentPink, fontSize: 14, fontWeight: weight.black },
  food: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    padding: 14,
    borderRadius: radius.card,
    backgroundColor: 'rgba(255,148,202,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,148,202,0.45)',
  },
  foodPressed: { opacity: 0.85 },
  foodStack: { flexDirection: 'row' },
  foodPhoto: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: colors.background },
  foodText: { flex: 1 },
  foodTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: weight.black },
  foodHint: { color: colors.textMuted, fontSize: 13, lineHeight: 18, marginTop: 2 },
  heading: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: weight.black,
    marginTop: 14,
  },
  headingPink: { color: colors.accentPink },
  teaser: { color: colors.textMuted, fontSize: 14, lineHeight: 19, marginTop: 4 },
  cards: { gap: 16, marginTop: 16, paddingBottom: spacing.inset },
});
