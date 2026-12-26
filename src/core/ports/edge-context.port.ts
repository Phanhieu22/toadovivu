export interface EdgeRequestMetadata {
  clientIp: string | null;
  country: string | null;
  rayId: string | null;
  protocol: string | null;
}

/**
 * Driven Port (Outbound) trích xuất thông tin kết nối từ Reverse Proxy / CDN Edge
 * (Cloudflare Tunnel / Orange-Cloud Proxy headers, Nginx, hoặc Direct).
 */
export interface EdgeContextPort {
  extractFromHeaders(headers: Headers): EdgeRequestMetadata;
}
