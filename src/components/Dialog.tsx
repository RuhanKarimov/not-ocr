// Uygulama içi onay penceresi (tarayıcının gri confirm kutusu yerine).
// confirmAsync() bunu kullanır; Esc / arka plana dokunmak = Vazgeç; odak Vazgeç'te başlar (güvenli seçim).
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Platform, Pressable, Text, View } from 'react-native';
import { ff, font, makeStyles, motion, radius, shadow, space, useReducedMotion, useTheme } from '../theme';
import { setConfirmHandler, type ConfirmRequest } from '../utils/confirm';
import { Btn } from './ui';

type Req = ConfirmRequest & { resolve: (ok: boolean) => void };

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [req, setReq] = useState<Req | null>(null);
  useEffect(() => {
    setConfirmHandler((r) => new Promise((resolve) => setReq({ ...r, resolve })));
    return () => setConfirmHandler(null);
  }, []);
  const close = (ok: boolean) => {
    req?.resolve(ok);
    setReq(null);
  };
  return (
    <>
      {children}
      {req && <ConfirmView req={req} onClose={close} />}
    </>
  );
}

function ConfirmView({ req, onClose }: { req: Req; onClose: (ok: boolean) => void }) {
  const s = useLocal();
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (!reduced) Animated.timing(v, { toValue: 1, duration: motion.base, useNativeDriver: true }).start();
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Modal transparent visible animationType="none" onRequestClose={() => onClose(false)}>
      <Animated.View style={[s.backdrop, { opacity: v }]}>
        <Pressable style={{ position: 'absolute', inset: 0 } as any} onPress={() => onClose(false)} accessibilityLabel="Vazgeç" />
        <Animated.View
          accessibilityRole="alert"
          style={[
            s.card,
            shadow(c, 3),
            { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] },
          ]}
        >
          <View style={[s.iconWrap, req.tone === 'primary' && { backgroundColor: c.primarySoft }]}>
            <Ionicons name={req.icon as any} size={24} color={req.tone === 'primary' ? c.primary : c.danger} />
          </View>
          <Text style={s.title}>{req.title}</Text>
          <Text style={s.message}>{req.message}</Text>
          <View style={s.actions}>
            <View style={{ flex: 1 }}>
              <Btn label="Vazgeç" onPress={() => onClose(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Btn
                variant={req.tone === 'primary' ? 'primary' : 'danger'}
                icon={req.icon as any}
                label={req.ok}
                onPress={() => onClose(true)}
              />
            </View>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const useLocal = makeStyles((c) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10,10,25,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: c.card,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: space.sm,
    alignItems: 'center',
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: c.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  title: { fontSize: font.h2, fontFamily: ff.bold, color: c.text },
  message: { fontSize: font.body, fontFamily: ff.regular, color: c.textMuted, textAlign: 'center', lineHeight: 22 },
  actions: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch', marginTop: space.md },
}));
