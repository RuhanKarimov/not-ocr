// Ayarlar → API anahtarları: kullanıcı kendi anahtarlarını girer, uygulama sunucusuz çalışır.
// Telefonda Android Keystore ile şifreli saklanır; ekranda gizli gösterilir.
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { resetCapabilities } from '../api/client';
import { loadKeys, saveKeys, type ApiKeys } from '../api/keys';
import { space } from '../theme';
import { Badge, Btn, Card, Field, IconBtn, Row, useStyles } from './ui';
import { useToast } from './Toast';

const FIELDS: { key: keyof ApiKeys; title: string; use: string; url: string; placeholder: string }[] = [
  {
    key: 'anthropic',
    title: 'Claude (Anthropic)',
    use: 'Kelime anlamı ve diyalogda kimin konuştuğunu bulma',
    url: 'https://console.anthropic.com/settings/keys',
    placeholder: 'sk-ant-…',
  },
  {
    key: 'deepgram',
    title: 'Deepgram',
    use: 'Seslendirme (karakter sesleri)',
    url: 'https://console.deepgram.com',
    placeholder: 'Deepgram API anahtarı',
  },
  {
    key: 'vision',
    title: 'Google Vision (isteğe bağlı)',
    use: 'El yazısı notlar için bulut OCR. Basılı notlarda gerekmez.',
    url: 'https://console.cloud.google.com/apis/credentials',
    placeholder: 'AIza…',
  },
];

export function ApiKeysCard({ onSaved }: { onSaved?: () => void }) {
  const s = useStyles();
  const toast = useToast();
  const [saved, setSaved] = useState<ApiKeys>({});
  const [draft, setDraft] = useState<ApiKeys>({});
  const [show, setShow] = useState(false);

  useEffect(() => {
    loadKeys().then((k) => {
      setSaved(k);
      setDraft(k);
    });
  }, []);

  const dirty = FIELDS.some((f) => (draft[f.key] ?? '').trim() !== (saved[f.key] ?? ''));

  const save = async (next: ApiKeys) => {
    await saveKeys(next);
    const k = await loadKeys();
    setSaved(k);
    setDraft(k);
    resetCapabilities();
    onSaved?.();
    toast('Anahtarlar kaydedildi');
  };

  return (
    <Card>
      <Row wrap={false}>
        <Text style={[s.h3, { flex: 1 }]} accessibilityRole="header">
          API anahtarları
        </Text>
        <IconBtn
          icon={show ? 'eye-off-outline' : 'eye-outline'}
          label={show ? 'Anahtarları gizle' : 'Anahtarları göster'}
          onPress={() => setShow((x) => !x)}
        />
      </Row>
      <Text style={s.caption}>
        Kendi anahtarlarını girersen kelime anlamı ve seslendirme bilgisayara bağlanmadan, internet olan her yerde
        çalışır. Anahtarlar sadece bu {Platform.OS === 'web' ? 'tarayıcıda' : 'telefonda (şifreli)'} saklanır; ücretleri
        kendi hesabından düşer.
      </Text>

      {FIELDS.map((f) => (
        <View key={f.key} style={{ gap: space.xs }}>
          <Row>
            <Text style={s.label}>{f.title}</Text>
            {saved[f.key] ? <Badge label="Kayıtlı" tone="success" /> : <Badge label="Yok" tone="muted" />}
          </Row>
          <Text style={s.caption}>{f.use}</Text>
          <Field
            value={draft[f.key] ?? ''}
            onChangeText={(v) => setDraft((d) => ({ ...d, [f.key]: v }))}
            placeholder={f.placeholder}
            secureTextEntry={!show}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            accessibilityLabel={`${f.title} API anahtarı`}
          />
          <View style={{ alignSelf: 'flex-start' }}>
            <Btn small variant="ghost" iconRight="open-outline" label="Anahtar nereden alınır?" onPress={() => Linking.openURL(f.url)} />
          </View>
        </View>
      ))}

      <Row>
        <Btn variant="primary" icon="save-outline" label="Kaydet" disabled={!dirty} onPress={() => save(draft)} />
        {Object.keys(saved).length > 0 && (
          <Btn variant="ghost" icon="trash-outline" label="Hepsini sil" onPress={() => save({})} />
        )}
      </Row>
    </Card>
  );
}
