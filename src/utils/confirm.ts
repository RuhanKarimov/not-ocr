// Silme gibi geri alınamaz işlemler için onay.
// Uygulama içi pencere (components/Dialog.tsx) açıksa onu kullanır; yoksa web'de window.confirm, mobilde Alert.
import { Alert, Platform } from 'react-native';

type Handler = (message: string, okLabel: string) => Promise<boolean>;
let handler: Handler | null = null;

export function setConfirmHandler(h: Handler | null) {
  handler = h;
}

export function confirmAsync(message: string, okLabel = 'Sil'): Promise<boolean> {
  if (handler) return handler(message, okLabel);
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert('Emin misin?', message, [
      { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, style: 'destructive', onPress: () => resolve(true) },
    ])
  );
}
