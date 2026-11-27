// Ortak bileşenler: tema renklerini kullanır, açık/koyu modda çalışır.
// Kurallar: ikonlar vektör (Ionicons), dokunma alanı ≥44, her ikon-butonun erişilebilir adı var.
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { MAX_WIDTH, TOUCH, font, icon, makeStyles, radius, space, useTheme } from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

// --- Sayfa iskeleti ---
export function Screen(props: { children: React.ReactNode; footer?: React.ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.screen}>
      <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {props.children}
      </ScrollView>
      {props.footer}
    </View>
  );
}

/** Üst başlık: geri bağlantısı, başlık, alt başlık, sağda işlemler */
export function Header(props: {
  title: string;
  subtitle?: string;
  back?: { label: string; onPress: () => void };
  right?: React.ReactNode;
}) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      {props.back && (
        <Pressable
          onPress={props.back.onPress}
          accessibilityRole="link"
          accessibilityLabel={`Geri: ${props.back.label}`}
          style={({ pressed }) => [s.backLink, pressed && { opacity: 0.6 }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={icon.md} color={c.primary} />
          <Text style={s.backText} numberOfLines={1}>
            {props.back.label}
          </Text>
        </Pressable>
      )}
      <View style={s.headerRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.h1} accessibilityRole="header">
            {props.title}
          </Text>
          {!!props.subtitle && <Text style={s.muted}>{props.subtitle}</Text>}
        </View>
        {props.right}
      </View>
    </View>
  );
}

export function Card(props: { children: React.ReactNode; style?: ViewStyle; tone?: 'default' | 'primary' }) {
  const s = useStyles();
  return <View style={[s.card, props.tone === 'primary' && s.cardPrimary, props.style]}>{props.children}</View>;
}

// --- Butonlar ---
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Btn(props: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  /** ikon yazının sağında (ör. "Sonraki") */
  iconRight?: IconName;
  variant?: Variant;
  /** eski kullanım: primary=true */
  primary?: boolean;
  danger?: boolean;
  small?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const s = useStyles();
  const { c } = useTheme();
  const variant: Variant = props.variant ?? (props.primary ? 'primary' : props.danger ? 'danger' : 'secondary');
  const fg =
    variant === 'primary' ? c.onPrimary : variant === 'danger' ? c.danger : variant === 'ghost' ? c.primary : c.text;
  return (
    <Pressable
      onPress={props.disabled ? undefined : props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      accessibilityState={{ disabled: !!props.disabled }}
      hitSlop={props.small ? 4 : 0}
      style={({ pressed, hovered }: any) => [
        s.btn,
        props.small && s.btnSmall,
        variant === 'primary' && s.btnPrimary,
        variant === 'secondary' && s.btnSecondary,
        variant === 'danger' && s.btnDanger,
        variant === 'ghost' && s.btnGhost,
        hovered && !props.disabled && s.btnHover,
        pressed && !props.disabled && s.btnPressed,
        props.disabled && s.btnDisabled,
      ]}
    >
      {props.icon && <Ionicons name={props.icon} size={props.small ? icon.sm : icon.md} color={fg} />}
      <Text style={[s.btnText, props.small && s.btnTextSmall, { color: fg }]}>{props.label}</Text>
      {props.iconRight && <Ionicons name={props.iconRight} size={props.small ? icon.sm : icon.md} color={fg} />}
    </Pressable>
  );
}

/** Sadece ikonlu buton; label erişilebilir ad olarak zorunlu */
export function IconBtn(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger' | 'primary';
}) {
  const s = useStyles();
  const { c } = useTheme();
  const color = props.tone === 'danger' ? c.danger : props.tone === 'primary' ? c.primary : c.textMuted;
  return (
    <Pressable
      onPress={props.disabled ? undefined : props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: !!props.disabled }}
      // @ts-expect-error: web'de fare üstünde ipucu
      title={props.label}
      style={({ pressed, hovered }: any) => [
        s.iconBtn,
        hovered && !props.disabled && s.iconBtnHover,
        pressed && !props.disabled && s.btnPressed,
        props.disabled && s.btnDisabled,
      ]}
    >
      <Ionicons name={props.icon} size={icon.md} color={color} />
    </Pressable>
  );
}

export function Chip(props: {
  label: string;
  active: boolean;
  onPress: () => void;
  small?: boolean;
  icon?: IconName;
}) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: props.active }}
      style={({ pressed, hovered }: any) => [
        s.chip,
        props.small && s.chipSmall,
        props.active && s.chipActive,
        hovered && !props.active && s.btnHover,
        pressed && s.btnPressed,
      ]}
    >
      {props.icon && (
        <Ionicons name={props.icon} size={icon.sm} color={props.active ? c.onPrimary : c.primary} />
      )}
      <Text style={[s.chipText, props.small && s.btnTextSmall, props.active && { color: c.onPrimary }]}>
        {props.label}
      </Text>
    </Pressable>
  );
}

export function Toggle(props: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => props.onChange(!props.value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: props.value }}
      style={s.toggleRow}
    >
      <View style={{ flex: 1 }}>
        <Text style={s.body}>{props.label}</Text>
        {!!props.hint && <Text style={s.caption}>{props.hint}</Text>}
      </View>
      <Switch
        value={props.value}
        onValueChange={props.onChange}
        trackColor={{ true: c.primary, false: c.border }}
        thumbColor="#fff"
      />
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label?: string; icon?: IconName }) {
  const s = useStyles();
  const { c } = useTheme();
  const { label, icon: ic, style, ...rest } = props;
  return (
    <View style={{ gap: space.xs, flex: (style as any)?.flex }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <View style={s.fieldWrap}>
        {ic && <Ionicons name={ic} size={icon.md} color={c.textMuted} />}
        <TextInput
          placeholderTextColor={c.textMuted}
          style={[s.fieldInput, style]}
          accessibilityLabel={label ?? rest.placeholder}
          {...rest}
        />
      </View>
    </View>
  );
}

/** Rozet: durum / sayı */
export function Badge(props: { label: string; tone?: 'muted' | 'primary' | 'success' | 'warning' | 'danger' }) {
  const s = useStyles();
  const { c } = useTheme();
  const map = {
    muted: [c.cardAlt, c.textMuted],
    primary: [c.primarySoft, c.primary],
    success: [c.successSoft, c.success],
    warning: [c.warningSoft, c.warning],
    danger: [c.dangerSoft, c.danger],
  } as const;
  const [bg, fg] = map[props.tone ?? 'muted'];
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color: fg }]}>{props.label}</Text>
    </View>
  );
}

export function EmptyState(props: { icon: IconName; title: string; text?: string; action?: React.ReactNode }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Ionicons name={props.icon} size={28} color={c.primary} />
      </View>
      <Text style={s.h3}>{props.title}</Text>
      {!!props.text && <Text style={[s.muted, { textAlign: 'center' }]}>{props.text}</Text>}
      {props.action}
    </View>
  );
}

/**
 * Ana içerik + işlem ikonları. Genişlik yetmezse ikonlar alt satıra, sağa yaslı iner
 * (başlık sıkışıp "ÖRNE K…" gibi bölünmesin).
 */
export function ItemRow(props: { main: React.ReactNode; actions: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0 }}>{props.main}</View>
      <View style={{ flexDirection: 'row', marginLeft: 'auto' }}>{props.actions}</View>
    </View>
  );
}

export function Row(props: { children: React.ReactNode; style?: ViewStyle; wrap?: boolean }) {
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: space.sm },
        props.wrap !== false && { flexWrap: 'wrap' },
        props.style,
      ]}
    >
      {props.children}
    </View>
  );
}

// --- Ortak stiller (ekranlar da kullanır) ---
export const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  content: {
    padding: space.lg,
    paddingBottom: space.xxl,
    gap: space.lg,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  backLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 32, gap: 2 },
  backText: { color: c.primary, fontSize: font.small, fontWeight: '600' },
  h1: { fontSize: font.h1, fontWeight: '700', color: c.text, letterSpacing: -0.5 },
  h2: { fontSize: font.h2, fontWeight: '700', color: c.text },
  h3: { fontSize: font.h3, fontWeight: '700', color: c.text },
  body: { fontSize: font.body, color: c.text, lineHeight: 24 },
  label: { fontSize: font.small, fontWeight: '600', color: c.text },
  muted: { fontSize: font.small, color: c.textMuted, lineHeight: 20 },
  caption: { fontSize: font.caption, color: c.textMuted, lineHeight: 18 },
  error: { fontSize: font.small, color: c.danger },
  warn: { fontSize: font.small, color: c.warning },
  link: { color: c.primary, fontWeight: '600' },
  card: {
    backgroundColor: c.card,
    borderRadius: radius.md,
    padding: space.lg,
    gap: space.md,
    borderWidth: 1,
    borderColor: c.border,
  },
  cardPrimary: { borderColor: c.primary, borderWidth: 1.5 },
  divider: { height: 1, backgroundColor: c.border },
  btn: {
    minHeight: TOUCH,
    paddingHorizontal: space.lg,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  btnSmall: { minHeight: 36, paddingHorizontal: space.md },
  btnPrimary: { backgroundColor: c.primary },
  btnSecondary: { backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border },
  btnDanger: { backgroundColor: c.dangerSoft },
  btnGhost: { backgroundColor: 'transparent' },
  btnHover: { opacity: 0.88 },
  btnPressed: { opacity: 0.7 },
  btnDisabled: { opacity: 0.4 },
  btnText: { fontSize: font.body, fontWeight: '600' },
  btnTextSmall: { fontSize: font.small },
  iconBtn: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnHover: { backgroundColor: c.cardAlt },
  chip: {
    minHeight: 36,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  chipSmall: { minHeight: 32, paddingHorizontal: space.sm + 2 },
  chipActive: { backgroundColor: c.primary, borderColor: c.primary },
  chipText: { color: c.text, fontSize: font.small, fontWeight: '500' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: TOUCH },
  fieldWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.sm,
    backgroundColor: c.card,
    paddingHorizontal: space.md,
  },
  fieldInput: { flex: 1, minHeight: TOUCH, fontSize: font.body, color: c.text },
  textArea: {
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.sm,
    padding: space.md,
    minHeight: 260,
    fontSize: font.body,
    lineHeight: 24,
    color: c.text,
    backgroundColor: c.card,
    textAlignVertical: 'top',
  },
  badge: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, alignSelf: 'flex-start' },
  badgeText: { fontSize: font.caption, fontWeight: '600' },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** ekranın altında sabit kart (kelime anlamı) */
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', padding: space.md },
  sheet: { width: '100%', maxWidth: MAX_WIDTH },
}));
