import { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  IMMUTABLE_CACHE_CONTROL,
  LEGACY_UPLOAD_PATH_PREFIX,
  isValidMediaKeySegments,
} from "@/core/domain/media";
import type {
  ObjectStoragePort,
  PresignedUploadInput,
  PresignedUploadTicket,
  PutObjectInput,
  StoredObjectMetadata,
  StoredObjectStream,
} from "@/core/ports/object-storage.port";

export interface S3CompatibleAdapterConfig {
  providerName?: "cloudflare-r2" | "s3-compatible";
  endpoint?: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  forcePathStyle?: boolean;
  /** Custom Domain / CDN URL công khai, ví dụ: https://cdn.vivu.vn */
  publicBaseUrl?: string | null;
  /** Các tiền tố URL công khai cũ khác (nếu từng đổi domain CDN) để hỗ trợ xoá object */
  additionalPublicBaseUrls?: string[];
  supportsDirectPresignedUpload?: boolean;
}

function trimTrailingSlashes(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as {
    name?: string;
    Code?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  if (e.$metadata?.httpStatusCode === 404) return true;
  const code = e.name || e.Code || e.code;
  return code === "NotFound" || code === "NoSuchKey" || code === "NoSuchBucket";
}

function toNodeReadable(body: unknown): Readable | null {
  if (!body) return null;
  if (body instanceof Readable) return body;
  if (typeof (body as { transformToWebStream?: () => ReadableStream }).transformToWebStream === "function") {
    const webStream = (body as { transformToWebStream: () => ReadableStream }).transformToWebStream();
    return Readable.fromWeb(webStream as unknown as import("node:stream/web").ReadableStream);
  }
  return null;
}

/**
 * Adapter cơ sở chuẩn S3 (dùng chung cho Cloudflare R2, AWS S3, Backblaze B2, DigitalOcean Spaces, Wasabi...).
 */
export class S3CompatibleStorageAdapter implements ObjectStoragePort {
  readonly providerName: "cloudflare-r2" | "s3-compatible";
  readonly supportsDirectPresignedUpload: boolean;

  protected readonly client: S3Client;
  protected readonly bucket: string;
  protected readonly publicBaseUrl: string | null;
  protected readonly knownPublicPrefixes: string[];

  constructor(cfg: S3CompatibleAdapterConfig) {
    this.providerName = cfg.providerName ?? "s3-compatible";
    this.bucket = cfg.bucket;
    this.publicBaseUrl = cfg.publicBaseUrl ? trimTrailingSlashes(cfg.publicBaseUrl) : null;
    this.supportsDirectPresignedUpload = cfg.supportsDirectPresignedUpload ?? true;

    const prefixes = new Set<string>([LEGACY_UPLOAD_PATH_PREFIX]);
    if (this.publicBaseUrl) prefixes.add(`${this.publicBaseUrl}/`);
    for (const extra of cfg.additionalPublicBaseUrls ?? []) {
      const normalized = trimTrailingSlashes(extra);
      if (normalized) prefixes.add(`${normalized}/`);
    }
    this.knownPublicPrefixes = Array.from(prefixes);

    this.client = new S3Client({
      region: cfg.region,
      ...(cfg.endpoint ? { endpoint: cfg.endpoint } : {}),
      forcePathStyle: cfg.forcePathStyle ?? false,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
      // Quan trọng cho Cloudflare R2 & Browser Presigned PUT:
      // Tránh AWS SDK v3 tự gắn header x-amz-checksum-crc32 mặc định làm lỗi chữ ký khi trình duyệt upload.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }

  hasDedicatedPublicBaseUrl(): boolean {
    return Boolean(this.publicBaseUrl);
  }

  resolvePublicUrl(key: string): string {
    const cleanKey = key.replace(/^\/+/, "");
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${cleanKey}`;
    }
    return `${LEGACY_UPLOAD_PATH_PREFIX}${cleanKey}`;
  }

  extractKeyFromUrl(url: string): string | null {
    const trimmed = url.trim();
    if (!trimmed) return null;

    // Bỏ qua tiền tố Cloudflare Image Transformations (/cdn-cgi/image/<opts>/<source>) nếu có
    const cfImgMatch = trimmed.match(/\/cdn-cgi\/image\/[^/]+\/(.+)$/);
    const candidate = cfImgMatch ? (cfImgMatch[1].startsWith("http") ? cfImgMatch[1] : `/${cfImgMatch[1]}`) : trimmed;

    for (const prefix of this.knownPublicPrefixes) {
      if (candidate.startsWith(prefix)) {
        const rawKey = candidate.slice(prefix.length).split("?")[0]?.split("#")[0] ?? "";
        const segments = rawKey.split("/").filter(Boolean);
        return isValidMediaKeySegments(segments) ? segments.join("/") : null;
      }
    }
    return null;
  }

  async putObject(input: PutObjectInput): Promise<{ key: string; publicUrl: string }> {
    const cacheControl = input.cacheControl ?? IMMUTABLE_CACHE_CONTROL;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        CacheControl: cacheControl,
      }),
    );

    return {
      key: input.key,
      publicUrl: this.resolvePublicUrl(input.key),
    };
  }

  async headObject(key: string): Promise<StoredObjectMetadata | null> {
    try {
      const res = await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      return {
        size: res.ContentLength ?? 0,
        contentType: res.ContentType,
        etag: res.ETag?.replace(/^"+|"+$/g, ""),
      };
    } catch (err) {
      if (isNotFoundError(err)) return null;
      throw err;
    }
  }

  async getObject(key: string): Promise<StoredObjectStream | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      const stream = toNodeReadable(res.Body);
      if (!stream) return null;

      return {
        stream,
        size: res.ContentLength ?? 0,
        contentType: res.ContentType,
        etag: res.ETag?.replace(/^"+|"+$/g, ""),
      };
    } catch (err) {
      if (isNotFoundError(err)) return null;
      throw err;
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  async createPresignedUpload(input: PresignedUploadInput): Promise<PresignedUploadTicket> {
    const expiresInSeconds = input.expiresInSeconds ?? 120;
    const cacheControl = input.cacheControl ?? IMMUTABLE_CACHE_CONTROL;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: input.key,
      ContentType: input.contentType,
      CacheControl: cacheControl,
    });

    const uploadUrl = await getSignedUrl(this.client, command, {
      expiresIn: expiresInSeconds,
      signableHeaders: new Set(["content-type", "cache-control"]),
    });

    return {
      key: input.key,
      uploadUrl,
      method: "PUT",
      headers: {
        "Content-Type": input.contentType,
        "Cache-Control": cacheControl,
      },
      publicUrl: this.resolvePublicUrl(input.key),
      expiresInSeconds,
    };
  }
}
