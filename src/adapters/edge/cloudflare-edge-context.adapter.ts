import type {
  EdgeContextPort,
  EdgeRequestMetadata,
} from "@/core/ports/edge-context.port";

/**
 * Adapter đọc metadata request từ hệ thống Cloudflare Proxy / Cloudflare Tunnel (`CF-Connecting-IP`, `CF-Ray`, `CF-IPCountry`),
 * tự động fallback sang chuẩn Reverse Proxy chung (`X-Forwarded-For`, `X-Real-IP`).
 */
export class CloudflareEdgeContextAdapter implements EdgeContextPort {
  extractFromHeaders(headers: Headers): EdgeRequestMetadata {
    const cfIp = headers.get("cf-connecting-ip")?.trim();
    const xff = headers
      .get("x-forwarded-for")
      ?.split(",")[0]
      ?.trim();
    const realIp = headers.get("x-real-ip")?.trim();

    return {
      clientIp: cfIp || xff || realIp || null,
      country: headers.get("cf-ipcountry")?.trim() || null,
      rayId: headers.get("cf-ray")?.trim() || null,
      protocol: headers.get("x-forwarded-proto")?.trim() || null,
    };
  }
}
