// Tam ekran fotoğraf: iki parmakla yakınlaştır, yakınken sürükle, çift dokun = yakınlaştır / sığdır.
// Geri tuşu ya da kapat düğmesi kapatır.
import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconBtn } from './ui';

const MAX = 6;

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
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const w = useSharedValue(1);
  const h = useSharedValue(1);

  // yakınken kenarların dışına kaymasın
  const clampX = (x: number, s: number) => {
    'worklet';
    const m = (w.value * (s - 1)) / 2;
    return Math.min(m, Math.max(-m, x));
  };
  const clampY = (y: number, s: number) => {
    'worklet';
    const m = (h.value * (s - 1)) / 2;
    return Math.min(m, Math.max(-m, y));
  };
  const reset = () => {
    'worklet';
    scale.value = withTiming(1);
    savedScale.value = 1;
    tx.value = withTiming(0);
    ty.value = withTiming(0);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.min(MAX, Math.max(1, savedScale.value * e.scale));
      tx.value = clampX(tx.value, scale.value);
      ty.value = clampY(ty.value, scale.value);
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1.02) reset();
    });

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onStart(() => {
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((e) => {
      if (scale.value <= 1) return;
      tx.value = clampX(startX.value + e.translationX, scale.value);
      ty.value = clampY(startY.value + e.translationY, scale.value);
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1) reset();
      else {
        scale.value = withTiming(2.5);
        savedScale.value = 2.5;
      }
    });

  const gesture = Gesture.Exclusive(doubleTap, Gesture.Simultaneous(pinch, pan));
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
        accessibilityLabel="Fotoğraf. İki parmakla yakınlaştır, çift dokunarak büyüt ya da sığdır."
      >
        <Animated.Image source={{ uri }} style={[StyleSheet.absoluteFill, style]} resizeMode="contain" />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  close: { position: 'absolute', right: 12, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 24 },
});
