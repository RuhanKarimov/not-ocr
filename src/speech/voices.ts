// Seslendirmede kullanılan Gemini hazır sesleri: 4 erkek + 4 kadın.
// Sunucudaki izin listesi (server/src/speech.ts VOICES) ile aynı olmalı.
export type Gender = 'male' | 'female' | 'unknown';

export interface Voice {
  id: string;
  gender: 'male' | 'female';
  label: string;
  /** sesin karakteri (Google'ın tanımı) */
  desc: string;
}

export const VOICES: Voice[] = [
  { id: 'Puck', gender: 'male', label: 'Erkek 1', desc: 'neşeli' },
  { id: 'Charon', gender: 'male', label: 'Erkek 2', desc: 'anlatıcı' },
  { id: 'Fenrir', gender: 'male', label: 'Erkek 3', desc: 'heyecanlı' },
  { id: 'Orus', gender: 'male', label: 'Erkek 4', desc: 'kararlı' },
  { id: 'Kore', gender: 'female', label: 'Kadın 1', desc: 'kararlı' },
  { id: 'Leda', gender: 'female', label: 'Kadın 2', desc: 'genç' },
  { id: 'Aoede', gender: 'female', label: 'Kadın 3', desc: 'ferah' },
  { id: 'Sulafat', gender: 'female', label: 'Kadın 4', desc: 'sıcak' },
];

export const DEFAULT_NARRATOR = 'Charon';
export const NARRATOR = 'Narrator';

export const voiceById = (id?: string) => VOICES.find((v) => v.id === id);
export const voiceLabel = (id?: string) => {
  const v = voiceById(id);
  return v ? `${v.label} · ${v.desc}` : '—';
};
export const isNarrator = (speaker: string) => speaker.trim().toLowerCase() === NARRATOR.toLowerCase();
