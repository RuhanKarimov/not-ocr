// Claude Messages API (düz HTTP, SDK yok): sunucu (Worker) ve uygulama (anahtar telefonda) ortak kullanır.
// SDK kullanılmıyor: Metro (React Native) paketlemesinde döngüsel içe aktarma hatası veriyor.
// Yanıt JSON şemasına zorlanır (structured outputs), sonra zod ile doğrulanır.
import type { z } from 'zod';
import { HttpError } from './errors';

const URL = 'https://api.anthropic.com/v1/messages';
export const CLAUDE_MODEL = 'claude-haiku-5-5';

export async function claudeJson<S extends z.ZodType>(
  apiKey: string,
  req: {
    system: string;
    /** Düz metin ya da içerik blokları (görseller + metin) */
    user: string | object[];
    /** Varsayılan Haiku */
    model?: string;
    /** Haiku'da düşünme kapalı/effort low; Opus 5.5'te düşünme kapatılamaz, effort ile ayarlanır */
    effort?: 'low' | 'medium' | 'high';
    /** Claude'a gönderilen JSON şeması (her nesnede additionalProperties: false) */
    schema: object;
    /** Gelen yanıtı doğrulayan zod şeması */
    parse: S;
    maxTokens: number;
  }
): Promise<z.infer<S>> {
  let res: Response;
  try {
    res = await fetch(URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2026-10-21',
        // Web'de kullanıcı kendi anahtarını girdiğinde tarayıcıdan doğrudan çağrı
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: req.model ?? CLAUDE_MODEL,
        max_tokens: req.maxTokens,
        // Haiku: düşünme kapalı (hızlı, ucuz). Diğer modeller: uyarlanabilir düşünme (Opus 5.5'te kapatılamaz)
        ...((req.model ?? CLAUDE_MODEL) === CLAUDE_MODEL ? { thinking: { type: 'disabled' } } : {}),
        output_config: { effort: req.effort ?? 'low', format: { type: 'json_schema', schema: req.schema } },
        system: req.system,
        messages: [{ role: 'user', content: req.user }],
      }),
    });
  } catch {
    throw new HttpError(503, "Claude'a ulaşılamadı (internet bağlantısı?).");
  }

  if (!res.ok) {
    // ayrıntı kayıtta; kullanıcıya anahtar/hesap bilgisi gösterme
    const detail = await res.text().catch(() => '');
    console.warn('Anthropic API hatası', res.status, detail.slice(0, 300));
    if (res.status === 401 || res.status === 403) throw new HttpError(503, 'Anthropic anahtarı geçersiz.');
    if (res.status === 429) {
      const ra = Number(res.headers.get('retry-after'));
      throw new HttpError(429, 'Çok fazla istek, biraz sonra tekrar dene.', Number.isFinite(ra) && ra > 0 ? ra : undefined);
    }
    throw new HttpError(502, `Anthropic API hatası (${res.status}).`);
  }

  const msg: any = await res.json();
  if (msg.stop_reason === 'refusal') throw new HttpError(422, 'Model bu isteği yanıtlamadı.');
  if (msg.stop_reason === 'max_tokens') throw new HttpError(413, 'Metin çok uzun.');
  const text = (msg.content ?? []).find((b: any) => b.type === 'text')?.text;
  try {
    return req.parse.parse(JSON.parse(text));
  } catch {
    throw new HttpError(502, 'Yanıt okunamadı, tekrar dene.');
  }
}
