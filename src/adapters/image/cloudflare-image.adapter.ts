import {
  LEGACY_UPLOAD_PATH_PREFIX,
  MEDIA_PRESET_SPECS,
  type ImageTransformSpec,
  type MediaVariantPreset,
} from "@/core/domain/media";
import type { ImageOptimizerPort } from "@/core/ports/image-optimizer.port";

export interface CloudflareImageOptimizerConfig {
  /** URL public của R2 Custom Domain (ví dụ https://cdn.vivu.vn) */
  storagePublicBaseUrl?: string | null;
  /**
   * Tuỳ chọn: Zone gốc bật Cloudflare Image Transformations (ví dụ https://vivu.vn).
   * Nếu bỏ trống, adapter gắn `/cdn-cgi/image/...` trực tiếp trên cùng origin của ảnh.
   */
  zoneBaseUrl?: string | null;
  /** Có cho phép resize ảnh từ domain bên thứ ba (Unsplash, Google...) hay không */
  allowExternalOrigins?: boolean;
}

function trimSlashes(v: string): string {
  return v.trim().replace(/\/+$/, "");
}

function buildDirectiveString(spec: ImageTransformSpec): string {
  const parts: string[] = [];
  if (spec.width && spec.width > 0) parts.push(`width=${Math.round(spec.width)}`);
  if (spec.height && spec.height > 0) parts.push(`height=${Math.round(spec.height)}`);
  if (spec.fit) parts.push(`fit=${spec.fit}`);
  if (spec.quality && spec.quality > 0) parts.push(`quality=${Math.round(spec.quality)}`);
  if (spec.format) parts.push(`format=${spec.format}`);
  return parts.join(",");
}

/**
 * Adapter tối ưu ảnh tại Edge bằng Cloudflare Image Transformations (`/cdn-cgi/image/...`).
 */
export class CloudflareImageOptimizerAdapter implements ImageOptimizerPort {
  readonly providerName = "cloudflare-images" as const;

  private readonly storagePublicBaseUrl: string | null;
  private readonly zoneBaseUrl: string | null;
  private readonly allowExternalOrigins: boolean;

  constructor(cfg: CloudflareImageOptimizerConfig = {}) {
    this.storagePublicBaseUrl = cfg.storagePublicBaseUrl
      ? trimSlashes(cfg.storagePublicBaseUrl)
      : null;
    this.zoneBaseUrl = cfg.zoneBaseUrl ? trimSlashes(cfg.zoneBaseUrl) : null;
    this.allowExternalOrigins = cfg.allowExternalOrigins ?? false;
  }

  optimizeUrl(
    src: string | null | undefined,
    presetOrSpec: MediaVariantPreset | ImageTransformSpec = "original",
  ): string {
    if (!src) return "";
    const trimmed = src.trim();
    if (
      !trimmed ||
      trimmed.startsWith("blob:") ||
      trimmed.startsWith("data:") ||
      trimmed.includes("/cdn-cgi/image/") ||
      /\.svg(\?|#|$)/i.test(trimmed) ||
      /\.gif(\?|#|$)/i.test(trimmed)
    ) {
      return trimmed;
    }

    const spec: ImageTransformSpec =
      typeof presetOrSpec === "string" ? MEDIA_PRESET_SPECS[presetOrSpec] : presetOrSpec;

    const directives = buildDirectiveString(spec);
    if (!directives) return trimmed;

    // 1) Ảnh nội bộ đường dẫn tương đối (/api/uploads/...)
    if (trimmed.startsWith(LEGACY_UPLOAD_PATH_PREFIX)) {
      const prefix = this.zoneBaseUrl ?? "";
      return `${prefix}/cdn-cgi/image/${directives}${trimmed}`;
    }

    // 2) Ảnh trên R2 Custom Domain (ví dụ https://cdn.vivu.vn/user/photo.webp)
    if (this.storagePublicBaseUrl && trimmed.startsWith(`${this.storagePublicBaseUrl}/`)) {
      if (this.zoneBaseUrl && this.zoneBaseUrl !== this.storagePublicBaseUrl) {
        return `${this.zoneBaseUrl}/cdn-cgi/image/${directives}/${trimmed}`;
      }
      const relativePath = trimmed.slice(this.storagePublicBaseUrl.length);
      return `${this.storagePublicBaseUrl}/cdn-cgi/image/${directives}${relativePath}`;
    }

    // 3) Ảnh bên ngoài (chỉ transform nếu bật allowExternalOrigins trên Cloudflare Zone)
    if (this.allowExternalOrigins && /^https?:\/\//i.test(trimmed)) {
      const prefix = this.zoneBaseUrl ?? "";
      return `${prefix}/cdn-cgi/image/${directives}/${trimmed}`;
    }

    return trimmed;
  }
}
