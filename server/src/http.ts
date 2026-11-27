/** İstemciye gösterilecek mesajı ve HTTP durumunu taşıyan hata */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}
