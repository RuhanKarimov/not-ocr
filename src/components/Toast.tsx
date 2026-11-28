// Kısa bildirim (toast): "Sözlüğe eklendi", "3 sayfa kaydedildi"... 3 sn sonra kendiliğinden kaybolur.
import { Ionicons } from '@expo/vector-icons';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { ff, font, icon, makeStyles, motion, radius, shadow, space, useReducedMotion, useTheme } from '../theme';
import type { IconName } from './ui';

type Tone = 'success' | 'info' | 'error';
interface ToastMsg {
  id: number;
  text: string;
  tone: Tone;
}

const ToastCtx = createContext<(text: string, tone?: Tone) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider(props: { children: React.ReactNode; bottomOffset?: number }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const n = useRef(0);
  const show = useCallback((text: string, tone: Tone = 'success') => setMsg({ id: ++n.current, text, tone }), []);
  return (
    <ToastCtx.Provider value={show}>
      {props.children}
      {msg && <ToastView key={msg.id} msg={msg} bottom={props.bottomOffset ?? 24} onDone={() => setMsg(null)} />}
    </ToastCtx.Provider>
  );
}

function ToastView({ msg, bottom, onDone }: { msg: ToastMsg; bottom: number; onDone: () => void }) {
  const s = useLocal();
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    const anim = (to: number) =>
      reduced
        ? Promise.resolve(v.setValue(to))
        : new Promise((r) => Animated.timing(v, { toValue: to, duration: motion.base, useNativeDriver: true }).start(r));
    anim(1);
    const t = setTimeout(() => anim(0).then(onDone), 3000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ic: IconName = msg.tone === 'error' ? 'alert-circle' : msg.tone === 'info' ? 'information-circle' : 'checkmark-circle';
  const color = msg.tone === 'error' ? c.danger : msg.tone === 'info' ? c.primary : c.success;
  return (
    <View pointerEvents="none" style={[s.wrap, { bottom }]}>
      <Animated.View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[
          s.toast,
          shadow(c, 3),
          { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
        ]}
      >
        <Ionicons name={ic} size={icon.md} color={color} />
        <Text style={s.text}>{msg.text}</Text>
      </Animated.View>
    </View>
  );
}

const useLocal = makeStyles((c) => ({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: space.lg },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.pill,
    paddingVertical: space.sm + 2,
    paddingHorizontal: space.lg,
    maxWidth: 480,
  },
  text: { fontSize: font.small, fontFamily: ff.semibold, color: c.text, flexShrink: 1 },
}));
