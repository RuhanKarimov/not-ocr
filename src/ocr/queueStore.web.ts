// Web: liste sadece sayfa açıkken tutulur (tarayıcı dosya adresleri yeniden yüklemede geçersiz olur).
export const keepFile = async (uri: string, _id: string) => uri;
export const dropFile = (_uri: string) => undefined;
export const discardPickerFile = (_uri: string) => undefined;
export const loadQueue = async <T>(): Promise<T[] | undefined> => undefined;
export const saveQueue = async (_items: unknown[]) => undefined;
export const findPickerPhotos = async (): Promise<string[]> => [];
