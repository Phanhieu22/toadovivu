export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB

export const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";

export const LEGACY_UPLOAD_PATH_PREFIX = "/api/uploads/";

export const MIME_TO_EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/avif": "avif",
};

export const EXT_TO_MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9._-]+$/;

export type MediaVariantPreset =
  | "thumb"
  | "card"
  | "gallery"
  | "hero"
  | "cover"
  | "original";

export interface ImageTransformSpec {
  width?: number;
  height?: number;
  quality?: number;
  fit?: "scale-down" | "contain" | "cover" | "crop" | "pad";
  format?: "auto" | "webp" | "avif";
}

export const MEDIA_PRESET_SPECS: Record<MediaVariantPreset, ImageTransformSpec> = {
  thumb: { width: 320, quality: 80, fit: "scale-down", format: "auto" },
  card: { width: 680, quality: 82, fit: "scale-down", format: "auto" },
  gallery: { width: 960, quality: 84, fit: "scale-down", format: "auto" },
  hero: { width: 1280, quality: 85, fit: "scale-down", format: "auto" },
  cover: { width: 1600, quality: 86, fit: "scale-down", format: "auto" },
  original: {},
};

export class MediaValidationError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: 400 | 413 = 400) {
    super(message);
    this.name = "MediaValidationError";
    this.statusCode = statusCode;
  }
}

export interface ValidatedMediaMeta {
  normalizedContentType: string;
  ext: string;
  size: number;
}

export function validateMediaUpload(input: {
  contentType: string;
  size: number;
}): ValidatedMediaMeta {
  const rawType = input.contentType.trim().toLowerCase();
  const ext = MIME_TO_EXT[rawType];
  if (!ext) {
    throw new MediaValidationError(
      "Định dạng ảnh không hỗ trợ (chỉ nhận WebP, JPG, PNG, GIF, AVIF).",
      400,
    );
  }

  if (!Number.isFinite(input.size) || input.size <= 0) {
    throw new MediaValidationError("File ảnh rỗng hoặc không hợp lệ.", 400);
  }

  if (input.size > MAX_UPLOAD_BYTES) {
    throw new MediaValidationError("Ảnh vượt quá giới hạn 12MB.", 413);
  }

  return {
    normalizedContentType: rawType === "image/jpg" ? "image/jpeg" : rawType,
    ext,
    size: input.size,
  };
}

export function sanitizeUserFolder(userId: string): string {
  const cleaned = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned || "anonymous";
}

export function buildUserMediaKey(params: {
  userId: string;
  ext: string;
  timestampMs: number;
  randomHex: string;
}): string {
  const folder = sanitizeUserFolder(params.userId);
  return `${folder}/${params.timestampMs}-${params.randomHex}.${params.ext}`;
}

export function isValidMediaKeySegments(segments: string[] | undefined | null): segments is string[] {
  if (!segments || segments.length === 0) return false;
  return segments.every(
    (s) => Boolean(s) && s !== "." && s !== ".." && SAFE_SEGMENT_REGEX.test(s),
  );
}

export function resolveMimeFromKey(key: string): string {
  const dotIdx = key.lastIndexOf(".");
  if (dotIdx < 0) return "application/octet-stream";
  const ext = key.slice(dotIdx).toLowerCase();
  return EXT_TO_MIME[ext] ?? "application/octet-stream";
}
