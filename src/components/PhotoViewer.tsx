// Tam ekran fotoğraf, harita gibi yakınlaştırma: iki parmağın arası / çift dokunulan yer yakınlaşır,
// tek parmakla gezdirilir, iki parmakla tek dokunuş uzaklaştırır.
// Geri tuşu ya da kapat düğmesi kapatır.
import React, { useEffect } from 'react';
import { Image, Modal, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconBtn } from './ui';

const MAX = 8;

export function PhotoViewer({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!uri} transparent={false} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* Modal ayrı pencere: hareketler için kendi kök görünümü gerekir */}
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000' }}>
        {!!uri && <ZoomableImage uri={uri} />}
        <View style={[styles.close, { top: insets.top + 8 }]}>
          <IconBtn icon="close" tone="onHero" label="Fotoğrafı kapat" onPress={onClose} />
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ZoomableImage({ uri }: { uri: string }) {
  // Dönüşüm: ekrandaki nokta = merkez + kaydırma + ölçek × (içerikteki nokta − merkez).
  // Bir noktayı sabit tutarak ölçek s0 → s1: kaydırma1 = odak − (odak − kaydırma0) × s1 / s0  (odak merkeze göre)
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  // hareket başındaki değerler
  const s0 = useSharedValue(1);
  const x0 = useSharedValue(0);
  const y0 = useSharedValue(0);
  const fx0 = useSharedValue(0);
  const fy0 = useSharedValue(0);
  const w = useSharedValue(1);
  const h = useSharedValue(1);
  // fotoğrafın kendi en/boy oranı (ekrana "contain" ile sığdırılır; üst-alt ya da yanlarda boşluk kalır)
  const ratio = useSharedValue(0);
  useEffect(() => {
    Image.getSize(uri, (iw, ih) => ih && (ratio.value = iw / ih), () => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri]);

  // ekrana sığdırılmış fotoğrafın boyutu
  const fitW = () => {
    'worklet';
    if (!ratio.value) return w.value;
    return Math.min(w.value, h.value * ratio.value);
  };
  const fitH = () => {
    'worklet';
    if (!ratio.value) return h.value;
    return Math.min(h.value, w.value / ratio.value);
  };
  // fotoğrafın kenarı ekranın içine girmesin (büyütülmüş fotoğraf ekranı doldurur, ekrandan küçükse ortada kalır)
  const clampX = (x: number, s: number) => {
    'worklet';
    const m = Math.max(0, (fitW() * s - w.value) / 2);
    return Math.min(m, Math.max(-m, x));
  };
  const clampY = (y: number, s: number) => {
    'worklet';
    const m = Math.max(0, (fitH() * s - h.value) / 2);
    return Math.min(m, Math.max(-m, y));
  };
  /** (fx, fy) noktası (merkeze göre) yerinde kalarak ölçeği `to`ya getir */
  const zoomAt = (fx: number, fy: number, to: number, animate: boolean) => {
    'worklet';
    const s = Math.min(MAX, Math.max(1, to));
    const nx = clampX(fx - ((fx - tx.value) * s) / scale.value, s);
    const ny = clampY(fy - ((fy - ty.value) * s) / scale.value, s);
    const cfg = { duration: 220 };
    scale.value = animate ? withTiming(s, cfg) : s;
    tx.value = animate ? withTiming(nx, cfg) : nx;
    ty.value = animate ? withTiming(ny, cfg) : ny;
  };

  // iki parmak: parmakların ortası sabit kalır; parmaklar birlikte kayarsa fotoğraf da kayar (harita gibi)
  const pinch = Gesture.Pinch()
    .onStart((e) => {
      s0.value = scale.value;
      x0.value = tx.value;
      y0.value = ty.value;
      fx0.value = e.focalX - w.value / 2;
      fy0.value = e.focalY - h.value / 2;
    })
    .onUpdate((e) => {
      const s = Math.min(MAX, Math.max(1, s0.value * e.scale));
      const fx = e.focalX - w.value / 2;
      const fy = e.focalY - h.value / 2;
      scale.value = s;
      tx.value = clampX(fx - ((fx0.value - x0.value) * s) / s0.value, s);
      ty.value = clampY(fy - ((fy0.value - y0.value) * s) / s0.value, s);
    });

  // tek parmak: yakınken gezdir
  const pan = Gesture.Pan()
    .maxPointers(1)
    .onStart(() => {
      x0.value = tx.value;
      y0.value = ty.value;
    })
    .onUpdate((e) => {
      if (scale.value <= 1) return;
      tx.value = clampX(x0.value + e.translationX, scale.value);
      ty.value = clampY(y0.value + e.translationY, scale.value);
    });

  // çift dokunuş: dokunulan yere yakınlaş (her seferinde 2 kat); en yakındaysa sığdır
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDistance(30)
    .onEnd((e) => {
      const fx = e.x - w.value / 2;
      const fy = e.y - h.value / 2;
      // ilk dokunuşta en az ekranı dolduracak kadar (basık fotoğrafta dokunulan yer dikeyde de yerinde kalsın)
      const fill = Math.max(w.value / fitW(), h.value / fitH());
      if (scale.value >= MAX - 0.01) zoomAt(0, 0, 1, true);
      else zoomAt(fx, fy, scale.value < 1.01 ? Math.max(2, fill) : scale.value * 2, true);
    });

  // iki parmakla tek dokunuş: bir kademe uzaklaş (haritadaki gibi)
  const twoFingerTap = Gesture.Tap()
    .minPointers(2)
    .onEnd(() => {
      zoomAt(0, 0, scale.value / 2 < 1.2 ? 1 : scale.value / 2, true);
    });

  const gesture = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, twoFingerTap));
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={{ flex: 1, overflow: 'hidden' }}
        onLayout={(e) => {
          w.value = e.nativeEvent.layout.width;
          h.value = e.nativeEvent.layout.height;
        }}
        accessible
        accessibilityLabel="Fotoğraf. İki parmakla istediğin yere yakınlaş, çift dokunduğun yer büyür, iki parmakla dokununca uzaklaşır."
      >
        <Animated.Image source={{ uri }} style={[StyleSheet.absoluteFill, style]} resizeMode="contain" />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  close: { position: 'absolute', right: 12, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 24 },
});
