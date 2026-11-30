// Telefonda klavye: yazı alanına dokununca sayfa o alanı klavyenin üstüne kaydırır (tüm ekranlar Screen'den geçer).
// Web'de keyboard.web.tsx (düz ScrollView; tarayıcı kendisi kaydırır).
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardAwareScrollView, KeyboardProvider } from 'react-native-keyboard-controller';

export function KeyboardRoot({ children }: { children: React.ReactNode }) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>{children}</KeyboardProvider>
    </GestureHandlerRootView>
  );
}

/** Odaklanan yazı alanını klavyenin üstünde tutan kaydırma alanı (altındaki düğme de görünsün diye pay bırakır) */
export const AwareScrollView = React.forwardRef<any, React.ComponentProps<typeof KeyboardAwareScrollView>>((props, ref) => (
  <KeyboardAwareScrollView ref={ref} bottomOffset={110} {...props} />
));
