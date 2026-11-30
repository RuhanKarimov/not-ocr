// Onay penceresi. Varsayılan: silme (kırmızı, "Sil"). Başka işler için düğme metni, simge ve başlık verilir
// (ör. ders türünü değiştirme: "Değiştir", normal renk). Uygulama içi pencere (components/Dialog.tsx) açıksa
// onu kullanır; yoksa web'de window.confirm, mobilde Alert.
import { Alert, Platform } from 'react-native';

export interface ConfirmOptions {
  /** Onay düğmesi (varsayılan "Sil") */
  ok?: string;
  /** danger: geri alınamaz silme; primary: olağan değişiklik */
  tone?: 'danger' | 'primary';
  /** Ionicons adı (varsayılan çöp kutusu) */
  icon?: string;
  /** Başlık (varsayılan "Emin misin?") */
  title?: string;
}
export type ConfirmRequest = Required<ConfirmOptions> & { message: string };

type Handler = (req: ConfirmRequest) => Promise<boolean>;
let handler: Handler | null = null;

export function setConfirmHandler(h: Handler | null) {
  handler = h;
}

export function confirmAsync(message: string, opts: string | ConfirmOptions = {}): Promise<boolean> {
  const o = typeof opts === 'string' ? { ok: opts } : opts;
  const req: ConfirmRequest = {
    message,
    ok: o.ok ?? 'Sil',
    tone: o.tone ?? 'danger',
    icon: o.icon ?? (o.tone === 'primary' ? 'help-circle-outline' : 'trash-outline'),
    title: o.title ?? 'Emin misin?',
  };
  if (handler) return handler(req);
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert(req.title, message, [
      { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
      { text: req.ok, style: req.tone === 'danger' ? 'destructive' : 'default', onPress: () => resolve(true) },
    ])
  );
}
