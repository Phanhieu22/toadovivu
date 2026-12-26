import "server-only";
import { CloudflareEdgeContextAdapter } from "@/adapters/edge/cloudflare-edge-context.adapter";
import { CloudflareTurnstileAdapter } from "@/adapters/security/cloudflare-turnstile.adapter";
import { NoopBotProtectionAdapter } from "@/adapters/security/noop-bot-protection.adapter";
import { CloudflareR2StorageAdapter } from "@/adapters/storage/cloudflare-r2.adapter";
import {
  LocalFsLegacyMediaReaderAdapter,
  NullLegacyMediaReaderAdapter,
} from "@/adapters/storage/local-fs-legacy.adapter";
import { MinioStorageAdapter } from "@/adapters/storage/minio.adapter";
import { S3CompatibleStorageAdapter } from "@/adapters/storage/s3-base.adapter";
import type { BotProtectionPort } from "@/core/ports/bot-protection.port";
import type { EdgeContextPort } from "@/core/ports/edge-context.port";
import type { LegacyMediaReaderPort } from "@/core/ports/legacy-media-reader.port";
import type { ObjectStoragePort } from "@/core/ports/object-storage.port";
import {
  MediaStorageUseCase,
  type LegacyRedirectMode,
  type MediaUploadMode,
} from "@/core/use-cases/media-storage.use-case";
import { VerifyBotChallengeUseCase } from "@/core/use-cases/verify-bot-challenge.use-case";

interface ServerContainerCache {
  storage?: ObjectStoragePort;
  legacyReader?: LegacyMediaReaderPort;
  mediaUseCase?: MediaStorageUseCase;
  botProtection?: BotProtectionPort;
  edgeContext?: EdgeContextPort;
  botUseCase?: VerifyBotChallengeUseCase;
}

const globalForContainer = globalThis as unknown as {
  __vivuHexContainer?: ServerContainerCache;
};

function getCache(): ServerContainerCache {
  if (!globalForContainer.__vivuHexContainer) {
    globalForContainer.__vivuHexContainer = {};
  }
  return globalForContainer.__vivuHexContainer;
}

function parseAdditionalPublicUrls(): string[] {
  return (process.env.STORAGE_LEGACY_PUBLIC_URLS ?? "")
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
}

function resolveStoragePublicUrl(): string | null {
  return (
    process.env.R2_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim() ||
    process.env.STORAGE_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_STORAGE_PUBLIC_URL?.trim() ||
    null
  );
}

function createStorageAdapter(): ObjectStoragePort {
  const rawProvider = process.env.STORAGE_PROVIDER?.trim().toLowerCase();
  const hasR2Creds = Boolean(
    process.env.R2_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim(),
  );

  // Tự động chọn Cloudflare R2 nếu STORAGE_PROVIDER=r2 hoặc đã điền đủ thông tin R2
  const provider = rawProvider || (hasR2Creds ? "r2" : "minio");

  if (provider === "r2" || provider === "cloudflare-r2") {
    const accountId = process.env.R2_ACCOUNT_ID?.trim();
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
    const bucket =
      process.env.R2_BUCKET_NAME?.trim() ||
      process.env.MINIO_BUCKET?.trim() ||
      "vivu-uploads";

    if (!accountId || !accessKeyId || !secretAccessKey) {
      throw new Error(
        "Thiếu cấu hình Cloudflare R2 trong .env (cần điền R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY hoặc đổi STORAGE_PROVIDER=minio).",
      );
    }

    return new CloudflareR2StorageAdapter({
      accountId,
      accessKeyId,
      secretAccessKey,
      bucket,
      jurisdiction: process.env.R2_JURISDICTION?.trim() || null,
      publicBaseUrl: resolveStoragePublicUrl(),
      additionalPublicBaseUrls: parseAdditionalPublicUrls(),
      enableDirectPresignedUpload: process.env.R2_PRESIGNED_UPLOAD !== "false",
    });
  }

  if (provider === "s3" || provider === "s3-compatible") {
    const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
    const bucket = process.env.S3_BUCKET_NAME?.trim() || "vivu-uploads";
    const region = process.env.S3_REGION?.trim() || "auto";

    if (!accessKeyId || !secretAccessKey) {
      throw new Error(
        "Thiếu cấu hình S3 trong .env (cần điền S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY).",
      );
    }

    return new S3CompatibleStorageAdapter({
      providerName: "s3-compatible",
      endpoint: process.env.S3_ENDPOINT?.trim() || undefined,
      region,
      accessKeyId,
      secretAccessKey,
      bucket,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      publicBaseUrl: resolveStoragePublicUrl(),
      additionalPublicBaseUrls: parseAdditionalPublicUrls(),
      supportsDirectPresignedUpload: process.env.S3_PRESIGNED_UPLOAD !== "false",
    });
  }

  return new MinioStorageAdapter({
    endPoint: process.env.MINIO_ENDPOINT?.trim() || "localhost",
    port: Number(process.env.MINIO_PORT || 9100),
    useSSL: process.env.MINIO_USE_SSL === "true",
    accessKey: process.env.MINIO_ACCESS_KEY?.trim() || "vivuadmin",
    secretKey: process.env.MINIO_SECRET_KEY?.trim() || "vivu-secret-change-me",
    bucket: process.env.MINIO_BUCKET?.trim() || "vivu-uploads",
    publicBaseUrl: process.env.MINIO_PUBLIC_URL?.trim() || null,
    enableDirectPresignedUpload: process.env.MINIO_PRESIGNED_UPLOAD === "true",
  });
}

function createLegacyReaderAdapter(): LegacyMediaReaderPort {
  if (process.env.LEGACY_UPLOADS_ENABLED === "false") {
    return new NullLegacyMediaReaderAdapter();
  }
  return new LocalFsLegacyMediaReaderAdapter(process.env.UPLOADS_DIR || "./data/uploads");
}

function createBotProtectionAdapter(): BotProtectionPort {
  const rawProvider = process.env.BOT_PROTECTION_PROVIDER?.trim().toLowerCase();
  if (rawProvider === "none" || rawProvider === "disabled") {
    return new NoopBotProtectionAdapter();
  }

  const siteKey =
    process.env.TURNSTILE_SITE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ||
    "";
  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim() || "";

  if (siteKey && secretKey) {
    return new CloudflareTurnstileAdapter({ siteKey, secretKey });
  }

  return new NoopBotProtectionAdapter();
}

export function getObjectStorage(): ObjectStoragePort {
  const cache = getCache();
  if (!cache.storage) {
    cache.storage = createStorageAdapter();
  }
  return cache.storage;
}

export function getLegacyMediaReader(): LegacyMediaReaderPort {
  const cache = getCache();
  if (!cache.legacyReader) {
    cache.legacyReader = createLegacyReaderAdapter();
  }
  return cache.legacyReader;
}

export function getMediaStorageUseCase(): MediaStorageUseCase {
  const cache = getCache();
  if (!cache.mediaUseCase) {
    const rawUploadMode = process.env.STORAGE_UPLOAD_MODE?.trim().toLowerCase();
    const uploadMode: MediaUploadMode =
      rawUploadMode === "presigned" || rawUploadMode === "proxy" ? rawUploadMode : "auto";

    const rawRedirectMode = process.env.STORAGE_LEGACY_REDIRECT_MODE?.trim().toLowerCase();
    const legacyRedirectMode: LegacyRedirectMode =
      rawRedirectMode === "always" || rawRedirectMode === "never" ? rawRedirectMode : "verify";

    cache.mediaUseCase = new MediaStorageUseCase(
      getObjectStorage(),
      getLegacyMediaReader(),
      {
        uploadMode,
        legacyRedirectMode,
        presignExpiresInSeconds: Number(process.env.STORAGE_PRESIGN_EXPIRES_SECONDS || 120),
      },
    );
  }
  return cache.mediaUseCase;
}

export function getBotProtection(): BotProtectionPort {
  const cache = getCache();
  if (!cache.botProtection) {
    cache.botProtection = createBotProtectionAdapter();
  }
  return cache.botProtection;
}

export function getEdgeContext(): EdgeContextPort {
  const cache = getCache();
  if (!cache.edgeContext) {
    cache.edgeContext = new CloudflareEdgeContextAdapter();
  }
  return cache.edgeContext;
}

export function getVerifyBotChallengeUseCase(): VerifyBotChallengeUseCase {
  const cache = getCache();
  if (!cache.botUseCase) {
    cache.botUseCase = new VerifyBotChallengeUseCase(getBotProtection(), getEdgeContext());
  }
  return cache.botUseCase;
}
