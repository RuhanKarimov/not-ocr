// Ders notu: hocanın tahtası / ders notu fotoğraflarından düzenli, bölümlere ayrılmış Türkçe ders notu.
// İki yol: (1) uygulama içinde Claude ile (kullanıcının anahtarı), (2) ücretsiz: fotoğraflar PDF + bu istem
// panoya kopyalanır, kullanıcı Claude uygulamasına yapıştırır (FREE_PROMPT).
import { z } from 'zod';
import { claudeJson } from './claude';

export const NOTES_MODELS = {
  /** En iyi el yazısı/formül okuma */
  best: { id: 'claude-opus-5-5', label: 'En iyi (Opus)' },
  /** Çok ucuz, basit notlar için */
  cheap: { id: 'claude-haiku-5-5', label: 'Ekonomik (Haiku)' },
} as const;
export type NotesQuality = keyof typeof NOTES_MODELS;

/** Bir istekte en fazla bu kadar fotoğraf (daha fazlası ders günlerine bölünmeli) */
export const MAX_NOTE_PHOTOS = 30;

const RULES = `Fotoğraflar bir üniversite dersinde çekildi: hocanın tahtaya yazdıkları ya da ders notları, çekiliş sırasıyla.
Görevin bunlardan öğrencinin çalışabileceği düzenli bir ders notu çıkarmak:
1. Okunabilen her şeyi eksiksiz aktar; hiçbir formülü, şekil açıklamasını ya da maddeyi atlama.
2. Kısaltmaları ve yarım bırakılmış ifadeleri aç; gerekirse kısa açıklama ekle. Senin eklediğin açıklamaları
   hocanın yazdıklarından ayır: "Açıklama:" ile başlat.
3. İçeriği konulara göre mantıklı bölümlere ayır (tahtanın sırasına sadık kal, aynı konuyu birleştir).
4. Formülleri düz metinle yaz (ör. η = 1 − T2/T1, P·v = R·T), birimleri ve sembollerin anlamını koru.
   Şekil ve grafikleri kısaca tarif et ("Şekil: T-s diyagramı, 1→2 izentropik sıkıştırma …").
5. Okunamayan yerleri [okunamadı] diye işaretle. Uydurma, tahmin ettiğin yerleri (?) ile belirt.
6. Türkçe yaz; teknik terimlerin İngilizcesi tahtada varsa parantezde koru.`;

const SYSTEM = `${RULES}
Çıktı biçimi: title = dersin o günkü konusunu özetleyen kısa başlık. sections = konular sırasıyla;
heading = bölüm başlığı, body = düz metin (Markdown kullanma). Madde için satır başında "• ", alt madde için
"  – " kullan; paragraflar arasında boş satır bırak.`;

/** Ücretsiz yol: Claude uygulamasına PDF ile birlikte yapıştırılacak istem */
export function freePrompt(course: string, day: string): string {
  return `Ekteki PDF, "${course}" dersinin ${day} tarihli ders fotoğraflarıdır.
${RULES}
Sonucu başlıklar ve maddelerle düzenli bir ders notu olarak yaz; en sonda "Kısa özet" ve "Kontrol soruları" (3-5 soru) ekle.`;
}

const NotesSchema = z.object({
  title: z.string(),
  sections: z.array(z.object({ heading: z.string(), body: z.string() })),
});
export type LectureNotes = z.infer<typeof NotesSchema>;

const NOTES_JSON = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: { heading: { type: 'string' }, body: { type: 'string' } },
        required: ['heading', 'body'],
        additionalProperties: false,
      },
    },
  },
  required: ['title', 'sections'],
  additionalProperties: false,
};

/** images: JPEG base64 (uzun kenar ~1568 px), çekiliş sırasıyla */
export async function lectureNotes(
  images: string[],
  course: string,
  day: string,
  apiKey: string,
  quality: NotesQuality
): Promise<LectureNotes> {
  const content = [
    ...images.slice(0, MAX_NOTE_PHOTOS).map((data) => ({
      type: 'image',
      source: { type: 'base64', media_type: 'image/jpeg', data },
    })),
    { type: 'text', text: `Ders: ${course}\nTarih: ${day}\nFotoğraf sayısı: ${images.length}` },
  ];
  const out = await claudeJson(apiKey, {
    system: SYSTEM,
    user: content,
    schema: NOTES_JSON,
    parse: NotesSchema,
    model: NOTES_MODELS[quality].id,
    effort: quality === 'best' ? 'medium' : 'low',
    maxTokens: 32000,
  });
  return { ...out, sections: out.sections.filter((s) => s.heading.trim() || s.body.trim()) };
}
