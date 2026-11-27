// Silme gibi geri alınamaz işlemler için onay: web'de window.confirm, mobilde Alert.
import { Alert, Platform } from 'react-native';

export function confirmAsync(message: string, okLabel = 'Sil'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert('Emin misin?', message, [
      { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, style: 'destructive', onPress: () => resolve(true) },
    ])
  );
}
