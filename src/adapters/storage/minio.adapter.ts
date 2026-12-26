import { Client } from "minio";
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

export interface MinioAdapterConfig {
  endPoint: string;
  port: number;
  useSSL: boolean;
  accessKey: string;
  secretKey: string;
  bucket: string;
  publicBaseUrl?: string | null;
  enableDirectPresignedUpload?: boolean;
}

function trimTrailingSlashes(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function isMinioNotFound(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  return code === "NotFound" || code === "NoSuchKey" || code === "NoSuchBucket";
}

/**
 * Adapter lưu trữ cho MinIO (phục vụ môi trường Local Docker hoặc Self-hosted Object Storage).
 */
export class MinioStorageAdapter implements ObjectStoragePort {
  readonly providerName = "minio" as const;
  readonly supportsDirectPresignedUpload: boolean;

  private readonly client: Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string | null;
  private bucketReadyPromise?: Promise<void>;

  constructor(cfg: MinioAdapterConfig) {
    this.bucket = cfg.bucket;
    this.publicBaseUrl = cfg.publicBaseUrl ? trimTrailingSlashes(cfg.publicBaseUrl) : null;
    this.supportsDirectPresignedUpload = cfg.enableDirectPresignedUpload ?? false;

    this.client = new Client({
      endPoint: cfg.endPoint,
      port: cfg.port,
      useSSL: cfg.useSSL,
      accessKey: cfg.accessKey,
      secretKey: cfg.secretKey,
    });
  }

  private ensureBucket(): Promise<void> {
    if (!this.bucketReadyPromise) {
      this.bucketReadyPromise = (async () => {
        const exists = await this.client.bucketExists(this.bucket);
        if (!exists) {
          await this.client.makeBucket(this.bucket);
        }
      })().catch((err) => {
        this.bucketReadyPromise = undefined;
        throw err;
      });
    }
    return this.bucketReadyPromise;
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

    const prefixes = [LEGACY_UPLOAD_PATH_PREFIX];
    if (this.publicBaseUrl) prefixes.push(`${this.publicBaseUrl}/`);

    for (const prefix of prefixes) {
      if (trimmed.startsWith(prefix)) {
        const rawKey = trimmed.slice(prefix.length).split("?")[0]?.split("#")[0] ?? "";
        const segments = rawKey.split("/").filter(Boolean);
        return isValidMediaKeySegments(segments) ? segments.join("/") : null;
      }
    }
    return null;
  }

  async putObject(input: PutObjectInput): Promise<{ key: string; publicUrl: string }> {
    await this.ensureBucket();
    const buf = Buffer.isBuffer(input.body) ? input.body : Buffer.from(input.body);
    await this.client.putObject(this.bucket, input.key, buf, buf.length, {
      "Content-Type": input.contentType,
      "Cache-Control": input.cacheControl ?? IMMUTABLE_CACHE_CONTROL,
    });

    return {
      key: input.key,
      publicUrl: this.resolvePublicUrl(input.key),
    };
  }

  async headObject(key: string): Promise<StoredObjectMetadata | null> {
    try {
      const stat = await this.client.statObject(this.bucket, key);
      return {
        size: stat.size,
        contentType: stat.metaData?.["content-type"],
        etag: stat.etag,
      };
    } catch (err) {
      if (isMinioNotFound(err)) return null;
      throw err;
    }
  }

  async getObject(key: string): Promise<StoredObjectStream | null> {
    try {
      const stat = await this.client.statObject(this.bucket, key);
      const stream = await this.client.getObject(this.bucket, key);
      return {
        stream,
        size: stat.size,
        contentType: stat.metaData?.["content-type"],
        etag: stat.etag,
      };
    } catch (err) {
      if (isMinioNotFound(err)) return null;
      throw err;
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.removeObject(this.bucket, key);
  }

  async createPresignedUpload(input: PresignedUploadInput): Promise<PresignedUploadTicket> {
    await this.ensureBucket();
    const expiresInSeconds = input.expiresInSeconds ?? 120;
    const uploadUrl = await this.client.presignedPutObject(
      this.bucket,
      input.key,
      expiresInSeconds,
    );

    return {
      key: input.key,
      uploadUrl,
      method: "PUT",
      headers: {
        "Content-Type": input.contentType,
      },
      publicUrl: this.resolvePublicUrl(input.key),
      expiresInSeconds,
    };
  }
}
