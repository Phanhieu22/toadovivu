import type { ImageOptimizerPort } from "@/core/ports/image-optimizer.port";

/**
 * Adapter mặc định (giữ nguyên URL gốc) dùng khi chạy Local hoặc chưa bật Cloudflare Image Transformations.
 */
export class PassthroughImageOptimizerAdapter implements ImageOptimizerPort {
  readonly providerName = "passthrough" as const;

  optimizeUrl(src: string | null | undefined): string {
    return src?.trim() ?? "";
  }
}
