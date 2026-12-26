import Script from "next/script";

/**
 * Nhúng Cloudflare Web Analytics (miễn phí, không dùng cookie) khi cấu hình NEXT_PUBLIC_CF_BEACON_TOKEN.
 * Lưu ý: Nếu bạn đã bật "Automatic setup" trên Cloudflare Dashboard (Orange Cloud Proxy),
 * có thể để trống biến này để tránh nạp trùng beacon.
 */
export function CloudflareAnalytics() {
  const token = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim();
  if (!token) return null;

  return (
    <Script
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token })}
      strategy="afterInteractive"
    />
  );
}
