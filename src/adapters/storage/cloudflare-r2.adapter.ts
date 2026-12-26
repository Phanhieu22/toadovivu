import { S3CompatibleStorageAdapter } from "./s3-base.adapter";

export interface CloudflareR2AdapterConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Tuỳ chọn: Jurisdictional endpoint (ví dụ "eu" hoặc "fedramp"), mặc định bỏ trống */
  jurisdiction?: string | null;
  /** Custom Domain CDN gắn với R2 Bucket (ví dụ: https://cdn.vivu.vn hoặc https://pub-xxx.r2.dev) */
  publicBaseUrl?: string | null;
  additionalPublicBaseUrls?: string[];
  enableDirectPresignedUpload?: boolean;
}

/**
 * Adapter lưu trữ chuyên biệt cho Cloudflare R2 (Zero Egress S3-compatible Object Storage).
 */
export class CloudflareR2StorageAdapter extends S3CompatibleStorageAdapter {
  constructor(cfg: CloudflareR2AdapterConfig) {
    const jurisdictionPart = cfg.jurisdiction?.trim() ? `.${cfg.jurisdiction.trim()}` : "";
    const endpoint = `https://${cfg.accountId.trim()}${jurisdictionPart}.r2.cloudflarestorage.com`;

    super({
      providerName: "cloudflare-r2",
      endpoint,
      region: "auto",
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
      bucket: cfg.bucket,
      forcePathStyle: false,
      publicBaseUrl: cfg.publicBaseUrl ?? null,
      additionalPublicBaseUrls: cfg.additionalPublicBaseUrls,
      supportsDirectPresignedUpload: cfg.enableDirectPresignedUpload ?? true,
    });
  }
}
