export interface LegacyMediaFile {
  data: Buffer;
  contentType: string;
}

/**
 * Driven Port (Outbound) để đọc ảnh cũ lưu trên ổ đĩa trước thời kỳ Object Storage.
 * Cho phép dễ dàng thay bằng NullAdapter khi chuyển sang môi trường Serverless (Cloudflare Workers).
 */
export interface LegacyMediaReaderPort {
  readFile(segments: string[]): Promise<LegacyMediaFile | null>;
}
