// Ortak bileşenler: tema renklerini kullanır, açık/koyu modda çalışır.
// Kurallar: ikonlar vektör (Ionicons), dokunma alanı ≥44, her ikon-butonun erişilebilir adı var,
// basınca hafif küçülme (hareketi azalt açıksa yok), yumuşak katmanlı gölgeler.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AwareScrollView } from './keyboard';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import {
  MAX_WIDTH,
  TOUCH,
  ff,
  font,
  icon,
  makeStyles,
  motion,
  radius,
  shadow,
  space,
  useReducedMotion,
  useTheme,
} from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

// --- Hareket ---
/** Basınca hafifçe küçülen Pressable (dokunma geri bildirimi) */
export function PressableScale(
  props: Omit<PressableProps, 'style'> & {
    style?: StyleProp<ViewStyle> | ((s: { pressed: boolean; hovered: boolean }) => StyleProp<ViewStyle>);
    scaleTo?: number;
    children: React.ReactNode;
  }
) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const { style, scaleTo = 0.97, children, onPressIn, onPressOut, ...rest } = props;
  const to = (v: number) =>
    reduced
      ? scale.setValue(1)
      : Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 0 }).start();
  return (
    <Pressable
      {...rest}
      onPressIn={(e) => {
        if (!rest.disabled) to(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        onPressOut?.(e);
      }}
    >
      {(state: any) => (
        <Animated.View
          style={[
            typeof style === 'function' ? style({ pressed: state.pressed, hovered: !!state.hovered }) : style,
            { transform: [{ scale }] },
          ]}
        >
          {children}
        </Animated.View>
      )}
    </Pressable>
  );
}

/** İçerik ilk göründüğünde yumuşak giriş (opaklık + 8px yukarı) */
export function FadeIn(props: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) return v.setValue(1);
    Animated.timing(v, { toValue: 1, duration: motion.enter, delay: props.delay ?? 0, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);
  return (
    <Animated.View
      style={[
        props.style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] },
      ]}
    >
      {props.children}
    </Animated.View>
  );
}

// --- Sayfa iskeleti ---
export function Screen(props: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** ana ekran ızgarası için daha geniş içerik */
  wide?: boolean;
  /** alttaki gezinme çubuğu için boşluk */
  bottomInset?: number;
  /** kaydırmayı dışarıdan yönetmek için (ör. seçili kelimeyi kartın üstüne getirmek) */
  scrollRef?: React.RefObject<any>;
  onScrollY?: (y: number) => void;
}) {
  const s = useStyles();
  // telefonda çentik / durum çubuğu altında kalmasın (web'de 0)
  const insets = useSafeAreaInsets();
  return (
    // boşluk dış kapta: kaydırılan içerik durum çubuğunun altına girmez
    <View style={[s.screen, { paddingTop: insets.top }]}>
      <AwareScrollView
        ref={props.scrollRef as any}
        style={s.screen}
        contentContainerStyle={[s.content, { paddingTop: space.xl }, props.wide && { maxWidth: 1040 }]}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={32}
        onScroll={props.onScrollY ? (e) => props.onScrollY!(e.nativeEvent.contentOffset.y) : undefined}
      >
        <View style={{ gap: space.lg }}>{props.children}</View>
        {!!props.bottomInset && <View style={{ height: props.bottomInset }} />}
      </AwareScrollView>
      {props.footer}
    </View>
  );
}

/** Üst başlık: geri bağlantısı, başlık, alt başlık, sağda işlemler */
export function Header(props: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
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
          style={({ pressed, hovered }: any) => [s.backLink, (pressed || hovered) && { opacity: 0.7 }]}
          hitSlop={8}
        >
          {/* Android'de platformun geri oku, web'de ‹ */}
          <Ionicons name={Platform.OS === 'android' ? 'arrow-back' : 'chevron-back'} size={icon.md} color={c.primary} />
          <Text style={s.backText} numberOfLines={1}>
            {props.back.label}
          </Text>
        </Pressable>
      )}
      {(!!props.title || !!props.right) && (
        <View style={s.headerRow}>
          <View style={{ flex: 1, gap: 2 }}>
            {!!props.eyebrow && <Text style={s.eyebrow}>{props.eyebrow}</Text>}
            {!!props.title && (
              <Text style={s.h1} accessibilityRole="header">
                {props.title}
              </Text>
            )}
            {!!props.subtitle && <Text style={s.muted}>{props.subtitle}</Text>}
          </View>
          {props.right}
        </View>
      )}
    </View>
  );
}

export function Card(props: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'default' | 'primary' | 'flat';
  elevation?: 1 | 2 | 3;
}) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View
      style={[
        s.card,
        props.tone !== 'flat' && shadow(c, props.elevation ?? 1),
        props.tone === 'primary' && s.cardPrimary,
        props.style,
      ]}
    >
      {props.children}
    </View>
  );
}

// --- Butonlar ---
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'onHero';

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
  const fg = {
    primary: c.onPrimary,
    danger: c.danger,
    ghost: c.primary,
    secondary: c.text,
    onHero: c.onHero,
  }[variant];
  return (
    <PressableScale
      onPress={props.disabled ? undefined : props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      accessibilityState={{ disabled: !!props.disabled }}
      hitSlop={props.small ? 4 : 0}
      style={({ hovered }) => [
        s.btn,
        props.small && s.btnSmall,
        variant === 'primary' && [s.btnPrimary, shadow(c, 1)],
        variant === 'secondary' && s.btnSecondary,
        variant === 'danger' && s.btnDanger,
        variant === 'ghost' && s.btnGhost,
        variant === 'onHero' && s.btnOnHero,
        hovered && !props.disabled && (variant === 'ghost' ? { backgroundColor: c.primarySoft } : s.btnHover),
        props.disabled && s.btnDisabled,
      ]}
    >
      {props.icon && <Ionicons name={props.icon} size={props.small ? icon.sm : icon.md} color={fg} />}
      <Text style={[s.btnText, props.small && s.btnTextSmall, { color: fg }]}>{props.label}</Text>
      {props.iconRight && <Ionicons name={props.iconRight} size={props.small ? icon.sm : icon.md} color={fg} />}
    </PressableScale>
  );
}

/** Sadece ikonlu buton; label erişilebilir ad olarak zorunlu */
export function IconBtn(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger' | 'primary' | 'onHero';
  active?: boolean;
}) {
  const s = useStyles();
  const { c } = useTheme();
  const color =
    props.tone === 'danger'
      ? c.danger
      : props.tone === 'primary' || props.active
        ? c.primary
        : props.tone === 'onHero'
          ? c.onHero
          : c.textMuted;
  return (
    <PressableScale
      onPress={props.disabled ? undefined : props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: !!props.disabled, selected: props.active }}
      scaleTo={0.9}
      // @ts-expect-error: web'de fare üstünde ipucu
      title={props.label}
      style={({ hovered }) => [
        s.iconBtn,
        props.active && { backgroundColor: c.primarySoft },
        hovered && !props.disabled && !props.active && s.iconBtnHover,
        props.disabled && s.btnDisabled,
      ]}
    >
      <Ionicons name={props.icon} size={icon.md} color={color} />
    </PressableScale>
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
    <PressableScale
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: props.active }}
      style={({ hovered }) => [
        s.chip,
        props.small && s.chipSmall,
        props.active && s.chipActive,
        hovered && !props.active && { borderColor: c.primary },
      ]}
    >
      {props.icon && <Ionicons name={props.icon} size={icon.sm} color={props.active ? c.onPrimary : c.primary} />}
      <Text style={[s.chipText, props.small && s.btnTextSmall, props.active && { color: c.onPrimary }]}>
        {props.label}
      </Text>
    </PressableScale>
  );
}

/** Bölümlü seçici (sekme gibi): filtreler için */
export function Segmented<T extends string>(props: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const s = useStyles();
  return (
    <View style={s.segment} accessibilityRole="tablist">
      {props.options.map((o) => {
        const on = o.value === props.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => props.onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.segmentItem, on && s.segmentItemOn]}
          >
            <Text style={[s.segmentText, on && s.segmentTextOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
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
        <Text style={s.bodyMedium}>{props.label}</Text>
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
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={{ gap: space.xs, flex: (style as any)?.flex }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <View style={[s.fieldWrap, focused && s.fieldFocused]}>
        {ic && <Ionicons name={ic} size={icon.md} color={focused ? c.primary : c.textMuted} />}
        <TextInput
          placeholderTextColor={c.textMuted}
          style={[s.fieldInput, style]}
          accessibilityLabel={label ?? rest.placeholder}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
        />
      </View>
    </View>
  );
}

/** Rozet: durum / sayı */
export function Badge(props: {
  label: string;
  tone?: 'muted' | 'primary' | 'success' | 'warning' | 'danger';
  icon?: IconName;
}) {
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
      {props.icon && <Ionicons name={props.icon} size={12} color={fg} />}
      <Text style={[s.badgeText, { color: fg }]}>{props.label}</Text>
    </View>
  );
}

export function EmptyState(props: { icon: IconName; title: string; text?: string; action?: React.ReactNode }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={s.empty}>
      <View style={s.emptyIconOuter}>
        <View style={s.emptyIcon}>
          <Ionicons name={props.icon} size={30} color={c.primary} />
        </View>
      </View>
      <Text style={[s.h3, { textAlign: 'center' }]}>{props.title}</Text>
      {!!props.text && <Text style={[s.muted, { textAlign: 'center', maxWidth: 420 }]}>{props.text}</Text>}
      {props.action}
    </View>
  );
}

/** Bölüm başlığı (liste üstü) */
export function SectionTitle(props: { title: string; right?: React.ReactNode }) {
  const s = useStyles();
  return (
    <View style={[s.headerRow, { alignItems: 'center' }]}>
      <Text style={[s.h3, { flex: 1 }]} accessibilityRole="header">
        {props.title}
      </Text>
      {props.right}
    </View>
  );
}

/**
 * Ana içerik + işlem ikonları. Genişlik yetmezse ikonlar alt satıra, sağa yaslı iner
 * (başlık sıkışıp "ÖRNE K…" gibi bölünmesin).
 */
export function ItemRow(props: { main: React.ReactNode; actions: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: space.sm }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 180 }}>{props.main}</View>
      <View style={{ flexDirection: 'row', marginLeft: 'auto' }}>{props.actions}</View>
    </View>
  );
}

export function Row(props: { children: React.ReactNode; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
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
    paddingTop: space.xl,
    paddingBottom: space.xxl,
    gap: space.lg,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  backLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 32, gap: 2 },
  backText: { color: c.primary, fontSize: font.small, fontFamily: ff.semibold },
  eyebrow: {
    fontSize: font.caption,
    fontFamily: ff.bold,
    color: c.primary,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  display: { fontSize: font.display, fontFamily: ff.xbold, color: c.text, letterSpacing: -0.8 },
  h1: { fontSize: font.h1, fontFamily: ff.xbold, color: c.text, letterSpacing: -0.6 },
  h2: { fontSize: font.h2, fontFamily: ff.bold, color: c.text, letterSpacing: -0.3 },
  h3: { fontSize: font.h3, fontFamily: ff.bold, color: c.text },
  body: { fontSize: font.body, fontFamily: ff.regular, color: c.text, lineHeight: 24 },
  bodyMedium: { fontSize: font.body, fontFamily: ff.medium, color: c.text, lineHeight: 22 },
  label: { fontSize: font.small, fontFamily: ff.semibold, color: c.text },
  muted: { fontSize: font.small, fontFamily: ff.regular, color: c.textMuted, lineHeight: 20 },
  caption: { fontSize: font.caption, fontFamily: ff.medium, color: c.textMuted, lineHeight: 18 },
  error: { fontSize: font.small, fontFamily: ff.medium, color: c.danger },
  warn: { fontSize: font.small, fontFamily: ff.medium, color: c.warning },
  link: { color: c.primary, fontFamily: ff.semibold },
  card: {
    backgroundColor: c.card,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
    borderWidth: 1,
    borderColor: c.border,
  },
  cardPrimary: { borderColor: c.primary, borderWidth: 1.5 },
  divider: { height: 1, backgroundColor: c.border },
  btn: {
    minHeight: TOUCH,
    paddingHorizontal: space.lg + 2,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  btnSmall: { minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.sm },
  btnPrimary: { backgroundColor: c.primary },
  btnSecondary: { backgroundColor: c.card, borderWidth: 1, borderColor: c.border },
  btnDanger: { backgroundColor: c.dangerSoft },
  btnGhost: { backgroundColor: 'transparent' },
  btnOnHero: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  btnHover: { opacity: 0.9 },
  btnDisabled: { opacity: 0.4 },
  btnText: { fontSize: font.body, fontFamily: ff.semibold },
  btnTextSmall: { fontSize: font.small },
  iconBtn: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnHover: { backgroundColor: c.cardAlt },
  chip: {
    minHeight: 36,
    paddingHorizontal: space.md + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
  },
  chipSmall: { minHeight: 32, paddingHorizontal: space.md },
  chipActive: { backgroundColor: c.primary, borderColor: c.primary },
  chipText: { color: c.text, fontSize: font.small, fontFamily: ff.medium },
  segment: {
    flexDirection: 'row',
    backgroundColor: c.cardAlt,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  segmentItem: {
    minHeight: 36,
    paddingHorizontal: space.sm + 2,
    flexGrow: 1,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
  },
  segmentItemOn: { backgroundColor: c.card, ...shadow(c, 1) },
  segmentText: { fontSize: font.small, fontFamily: ff.medium, color: c.textMuted },
  segmentTextOn: { color: c.text, fontFamily: ff.semibold },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: TOUCH + 8 },
  fieldWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1.5,
    borderColor: c.border,
    borderRadius: radius.md,
    backgroundColor: c.card,
    paddingHorizontal: space.md,
  },
  fieldFocused: { borderColor: c.primary },
  fieldInput: { flex: 1, minHeight: TOUCH, fontSize: font.body, fontFamily: ff.regular, color: c.text, outlineStyle: 'none' as any },
  textArea: {
    borderWidth: 1.5,
    borderColor: c.border,
    borderRadius: radius.md,
    padding: space.lg,
    minHeight: 260,
    fontSize: font.body,
    fontFamily: ff.regular,
    lineHeight: 24,
    color: c.text,
    backgroundColor: c.card,
    textAlignVertical: 'top',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: font.caption, fontFamily: ff.semibold },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl, paddingHorizontal: space.lg },
  emptyIconOuter: {
    width: 84,
    height: 84,
    borderRadius: radius.pill,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: c.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow(c, 1),
  },
  /** ekranın altında sabit kart (kelime anlamı) */
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', padding: space.md },
  sheet: { width: '100%', maxWidth: MAX_WIDTH },
}));
