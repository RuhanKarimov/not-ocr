/** İstemciye gösterilecek mesajı ve HTTP durumunu taşıyan hata */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    /** 429'da: kaç saniye sonra tekrar denenebilir */
    public retryAfter?: number
  ) {
    super(message);
  }
}
