import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { CloudflareAnalytics } from "@/components/analytics/cloudflare-analytics";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
  display: "swap",
});

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

export const metadata: Metadata = {
  // Dùng để chuyển đường dẫn ảnh tương đối (/api/uploads/...) thành URL tuyệt đối cho OG/Twitter
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Vivu – Ăn ngon, đi xa, chụp đẹp",
  description: "Review quán ăn ngon và điểm đến thú vị khắp 34 tỉnh thành Việt Nam, qua ống kính của cộng đồng.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${sans.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <CloudflareAnalytics />
      </body>
    </html>
  );
}
