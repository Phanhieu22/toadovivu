import type { ImageTransformSpec, MediaVariantPreset } from "@/core/domain/media";

/**
 * Driven Port (Outbound) cho biến đổi & tối ưu hình ảnh trên CDN Edge
 * (ví dụ: Cloudflare Image Transformations `/cdn-cgi/image/...` hoặc Passthrough).
 */
export interface ImageOptimizerPort {
  readonly providerName: "cloudflare-images" | "passthrough";

  optimizeUrl(
    src: string | null | undefined,
    presetOrSpec?: MediaVariantPreset | ImageTransformSpec,
  ): string;
}
