// Seyrek işlemler için yerinde açılan menü: ⋮ düğmesi + altında yazılı satırlar.
// Ekranda sadece ana işlem görünür; ad değiştirme, tür değiştirme, taşıma, silme buraya toplanır.
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { ff, font, makeStyles, radius, space, useTheme } from '../theme';

export interface MenuItem {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  danger?: boolean;
  /** gösterilmez (ör. ilk bölümde "Yukarı taşı") */
  hidden?: boolean;
}

/** onHero: renkli kapak üstünde (yarı saydam beyaz zemin) */
export function MenuItems({ items, onHero, onDone }: { items: MenuItem[]; onHero?: boolean; onDone?: () => void }) {
  const ms = useLocal();
  const { c } = useTheme();
  return (
    <Animated.View
      entering={FadeIn.duration(160)}
      exiting={FadeOut.duration(110)}
      style={[ms.list, onHero && ms.listHero]}
      accessibilityRole="menu"
    >
      {items
        .filter((i) => !i.hidden)
        .map((i, n) => {
          const color = onHero ? c.onHero : i.danger ? c.danger : c.text;
          return (
            <Pressable
              key={i.label}
              onPress={() => {
                onDone?.();
                i.onPress();
              }}
              accessibilityRole="menuitem"
              style={({ pressed }) => [ms.item, n > 0 && (onHero ? ms.sepHero : ms.sep), pressed && (onHero ? ms.pressedHero : ms.pressed)]}
            >
              <Ionicons name={i.icon} size={20} color={color} />
              <Text style={[ms.label, { color }]}>{i.label}</Text>
            </Pressable>
          );
        })}
    </Animated.View>
  );
}

const useLocal = makeStyles((c) => ({
  list: { borderRadius: radius.md, backgroundColor: c.cardAlt, overflow: 'hidden' },
  listHero: { backgroundColor: 'rgba(255,255,255,0.16)' },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: space.md },
  sep: { borderTopWidth: 1, borderColor: c.border },
  sepHero: { borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  pressed: { backgroundColor: c.primarySoft },
  pressedHero: { backgroundColor: 'rgba(255,255,255,0.12)' },
  label: { fontSize: font.body, fontFamily: ff.medium },
}));
