// Sunucusuz mod: kullanıcı kendi anahtarını girdiyse işlemi telefonda/tarayıcıda doğrudan yap.
// Sunucu (server/) ile aynı kod: shared/ klasörü.
import { defineWord } from '../../shared/define';
import { lectureNotes } from '../../shared/notes';
import { splitScript, synthesize } from '../../shared/speech';
import { recognizeGoogle } from '../../shared/vision';
import type { ApiKeys } from './keys';

/** Bu yol için anahtar varsa çalıştırılacak işi döndürür, yoksa null (sunucuya gidilir) */
export function directCall(path: string, body: any, keys: ApiKeys): (() => Promise<unknown>) | null {
  switch (path) {
    case '/api/define':
      return keys.anthropic
        ? () => defineWord(body.word, body.sentence, body.known ?? [], keys.anthropic!)
        : null;
    case '/api/script':
      return keys.anthropic
        ? async () => ({ segments: await splitScript(body.text, body.known ?? [], keys.anthropic!) })
        : null;
    case '/api/notes':
      return keys.anthropic
        ? () => lectureNotes(body.images, body.course, body.day, keys.anthropic!, body.quality)
        : null;
    case '/api/tts':
      return keys.deepgram ? () => synthesize(body.text, body.voice, { deepgram: keys.deepgram }) : null;
    case '/api/vision':
      return keys.vision ? () => recognizeGoogle(body.image, body.lang, keys.vision!) : null;
  }
  return null;
}
