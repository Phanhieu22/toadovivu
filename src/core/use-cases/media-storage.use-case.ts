import type { Readable } from "node:stream";
import {
  IMMUTABLE_CACHE_CONTROL,
  buildUserMediaKey,
  isValidMediaKeySegments,
  resolveMimeFromKey,
  validateMediaUpload,
} from "@/core/domain/media";
import type { LegacyMediaReaderPort } from "@/core/ports/legacy-media-reader.port";
import type {
  ObjectStoragePort,
  PresignedUploadTicket,
} from "@/core/ports/object-storage.port";

export type MediaUploadMode = "auto" | "presigned" | "proxy";
export type LegacyRedirectMode = "verify" | "always" | "never";

export type PreparedUploadResult =
  | { mode: "presigned"; ticket: PresignedUploadTicket }
  | { mode: "proxy" };

export type MediaDeliveryResult =
  | { kind: "not-found" }
  | { kind: "redirect"; location: string; status: 301 }
  | { kind: "not-modified"; etag: string; cacheControl: string }
  | {
      kind: "stream";
      stream: Readable;
      size: number;
      contentType: string;
      etag?: string;
      cacheControl: string;
    }
  | {
      kind: "buffer";
      data: Buffer;
      contentType: string;
      cacheControl: string;
    };

function randomHex(byteLength = 5): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function normalizeEtagHeader(rawEtag: string | undefined): string | undefined {
  if (!rawEtag) return undefined;
  const trimmed = rawEtag.trim().replace(/^"+|"+$/g, "");
  return trimmed ? `"${trimmed}"` : undefined;
}

export class MediaStorageUseCase {
  constructor(
    private readonly storage: ObjectStoragePort,
    private readonly legacyReader: LegacyMediaReaderPort,
    private readonly options: {
      uploadMode?: MediaUploadMode;
      legacyRedirectMode?: LegacyRedirectMode;
      presignExpiresInSeconds?: number;
    } = {},
  ) {}

  /**
   * Chuẩn bị phiên tải ảnh lên:
   * - Nếu adapter hỗ trợ Presigned Direct Upload (ví dụ Cloudflare R2) và chế độ là "auto" | "presigned",
   *   cấp URL ký sẵn để trình duyệt PUT thẳng lên R2 (giải phóng 100% băng thông khỏi Next.js server).
   * - Ngược lại, chỉ định client dùng chế độ "proxy" (`POST /api/upload`).
   */
  async prepareUpload(input: {
    userId: string;
    contentType: string;
    size: number;
  }): Promise<PreparedUploadResult> {
    const validated = validateMediaUpload({
      contentType: input.contentType,
      size: input.size,
    });

    const mode = this.options.uploadMode ?? "auto";
    const canPresign =
      mode !== "proxy" &&
      Boolean(this.storage.createPresignedUpload) &&
      (mode === "presigned" || this.storage.supportsDirectPresignedUpload);

    if (!canPresign || !this.storage.createPresignedUpload) {
      return { mode: "proxy" };
    }

    const key = buildUserMediaKey({
      userId: input.userId,
      ext: validated.ext,
      timestampMs: Date.now(),
      randomHex: randomHex(5),
    });

    const ticket = await this.storage.createPresignedUpload({
      key,
      contentType: validated.normalizedContentType,
      contentLength: validated.size,
      cacheControl: IMMUTABLE_CACHE_CONTROL,
      expiresInSeconds: this.options.presignExpiresInSeconds ?? 120,
    });

    return { mode: "presigned", ticket };
  }

  /**
   * Upload trực tiếp qua server (dùng cho chế độ proxy hoặc fallback khi trình duyệt bị chặn CORS).
   */
  async uploadDirect(input: {
    userId: string;
    data: Buffer;
    contentType: string;
    size: number;
  }): Promise<{ key: string; url: string }> {
    const validated = validateMediaUpload({
      contentType: input.contentType,
      size: input.size,
    });

    const key = buildUserMediaKey({
      userId: input.userId,
      ext: validated.ext,
      timestampMs: Date.now(),
      randomHex: randomHex(5),
    });

    const stored = await this.storage.putObject({
      key,
      body: input.data,
      contentType: validated.normalizedContentType,
      cacheControl: IMMUTABLE_CACHE_CONTROL,
    });

    return {
      key: stored.key,
      url: stored.publicUrl,
    };
  }

  /**
   * Phục vụ đường dẫn `/api/uploads/[...path]`:
   * - Khi đã cấu hình CDN/Custom Domain cho R2: tự động 301 Redirect sang Edge CDN.
   * - Khi chạy private bucket hoặc MinIO local: stream trực tiếp kèm ETag / 304.
   * - Fallback về LegacyMediaReaderPort (`./data/uploads`) cho ảnh cũ chưa migrate.
   */
  async readOrRedirectMedia(input: {
    segments: string[] | undefined;
    ifNoneMatch?: string | null;
  }): Promise<MediaDeliveryResult> {
    if (!isValidMediaKeySegments(input.segments)) {
      return { kind: "not-found" };
    }

    const segments = input.segments;
    const key = segments.join("/");
    const fallbackType = resolveMimeFromKey(key);
    const redirectMode = this.options.legacyRedirectMode ?? "verify";

    if (this.storage.hasDedicatedPublicBaseUrl() && redirectMode !== "never") {
      if (redirectMode === "always") {
        return {
          kind: "redirect",
          location: this.storage.resolvePublicUrl(key),
          status: 301,
        };
      }

      try {
        const meta = await this.storage.headObject(key);
        if (meta) {
          return {
            kind: "redirect",
            location: this.storage.resolvePublicUrl(key),
            status: 301,
          };
        }
      } catch (err) {
        console.error(`[media] ${this.storage.providerName} headObject failed:`, err);
      }
    } else {
      try {
        const obj = await this.storage.getObject(key);
        if (obj) {
          const etag = normalizeEtagHeader(obj.etag);
          if (etag && input.ifNoneMatch === etag) {
            obj.stream.destroy();
            return {
              kind: "not-modified",
              etag,
              cacheControl: IMMUTABLE_CACHE_CONTROL,
            };
          }

          return {
            kind: "stream",
            stream: obj.stream,
            size: obj.size,
            contentType: obj.contentType || fallbackType,
            etag,
            cacheControl: IMMUTABLE_CACHE_CONTROL,
          };
        }
      } catch (err) {
        console.error(`[media] ${this.storage.providerName} getObject failed:`, err);
      }
    }

    const legacy = await this.legacyReader.readFile(segments);
    if (legacy) {
      return {
        kind: "buffer",
        data: legacy.data,
        contentType: legacy.contentType || fallbackType,
        cacheControl: IMMUTABLE_CACHE_CONTROL,
      };
    }

    return { kind: "not-found" };
  }

  /**
   * Xoá toàn bộ object thuộc bài viết (tự động nhận diện cả URL `/api/uploads/...` cũ lẫn URL Cloudflare R2 CDN mới).
   */
  async deleteMediaByUrls(urls: Iterable<string>): Promise<void> {
    const keys = new Set<string>();
    for (const url of urls) {
      if (!url) continue;
      const key = this.storage.extractKeyFromUrl(url);
      if (key) keys.add(key);
    }

    if (keys.size === 0) return;

    await Promise.allSettled(
      Array.from(keys).map((key) => this.storage.deleteObject(key)),
    );
  }
}
