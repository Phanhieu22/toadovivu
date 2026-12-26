import type { Readable } from "node:stream";

export interface StoredObjectMetadata {
  size: number;
  contentType?: string;
  etag?: string;
}

export interface StoredObjectStream extends StoredObjectMetadata {
  stream: Readable;
}

export interface PutObjectInput {
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
  cacheControl?: string;
}

export interface PresignedUploadInput {
  key: string;
  contentType: string;
  contentLength: number;
  cacheControl?: string;
  expiresInSeconds?: number;
}

export interface PresignedUploadTicket {
  key: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  publicUrl: string;
  expiresInSeconds: number;
}

/**
 * Driven Port (Outbound) cho tầng lưu trữ file/object (Cloudflare R2, MinIO, AWS S3, ...).
 * Tầng Domain & Use Cases chỉ giao tiếp qua interface này, hoàn toàn độc lập với SDK hạ tầng.
 */
export interface ObjectStoragePort {
  readonly providerName: "cloudflare-r2" | "minio" | "s3-compatible";
  readonly supportsDirectPresignedUpload: boolean;

  putObject(input: PutObjectInput): Promise<{ key: string; publicUrl: string }>;
  getObject(key: string): Promise<StoredObjectStream | null>;
  headObject(key: string): Promise<StoredObjectMetadata | null>;
  deleteObject(key: string): Promise<void>;

  createPresignedUpload?(input: PresignedUploadInput): Promise<PresignedUploadTicket>;

  /** Trả về URL hiển thị công khai (ví dụ: https://cdn.vivu.vn/<key> hoặc /api/uploads/<key>) */
  resolvePublicUrl(key: string): string;

  /** True khi storage đã gắn Custom Domain / CDN riêng (ví dụ Cloudflare R2 Custom Domain) */
  hasDedicatedPublicBaseUrl(): boolean;

  /** Trích xuất object key từ một URL bài viết (hỗ trợ cả URL CDN mới lẫn /api/uploads/... cũ) */
  extractKeyFromUrl(url: string): string | null;
}
