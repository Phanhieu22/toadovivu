import { CloudflareImageOptimizerAdapter } from "@/adapters/image/cloudflare-image.adapter";
import { PassthroughImageOptimizerAdapter } from "@/adapters/image/passthrough-image.adapter";
import type { ImageTransformSpec, MediaVariantPreset } from "@/core/domain/media";
import type { ImageOptimizerPort } from "@/core/ports/image-optimizer.port";

let cachedOptimizer: ImageOptimizerPort | undefined;

function createImageOptimizer(): ImageOptimizerPort {
  const enabled = process.env.NEXT_PUBLIC_CF_IMAGE_RESIZING === "true";
  if (!enabled) {
    return new PassthroughImageOptimizerAdapter();
  }

  return new CloudflareImageOptimizerAdapter({
    storagePublicBaseUrl:
      process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
      process.env.NEXT_PUBLIC_STORAGE_PUBLIC_URL ||
      null,
    zoneBaseUrl: process.env.NEXT_PUBLIC_CF_IMAGE_ZONE_URL || null,
    allowExternalOrigins: process.env.NEXT_PUBLIC_CF_IMAGE_ALLOW_EXTERNAL === "true",
  });
}

export function getImageOptimizer(): ImageOptimizerPort {
  if (!cachedOptimizer) {
    cachedOptimizer = createImageOptimizer();
  }
  return cachedOptimizer;
}

/**
 * Helper dùng chung cho cả Server Component lẫn Client Component (`PostCard`, `GalleryView`, `PostArticle`).
 * Khi tắt `NEXT_PUBLIC_CF_IMAGE_RESIZING`, hàm trả về nguyên vẹn URL gốc không thêm chi phí xử lý.
 */
export function optimizeImageUrl(
  src: string | null | undefined,
  presetOrSpec: MediaVariantPreset | ImageTransformSpec = "original",
): string {
  return getImageOptimizer().optimizeUrl(src, presetOrSpec);
}
