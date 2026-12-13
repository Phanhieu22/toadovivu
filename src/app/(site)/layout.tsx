import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <footer className="border-t border-stone-200 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 text-sm text-stone-500 sm:flex-row">
          <p>
            <span className="font-display text-lg font-extrabold text-stone-900">
              Vivu<span className="text-orange-600">.</span>
            </span>{" "}
            · Ăn ngon, đi xa, chụp đẹp.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/feedback" className="font-medium text-stone-600 hover:text-stone-900">
              Đóng góp ý kiến
            </Link>
            <span>© {2026} Vivu. Ảnh & nội dung thuộc về tác giả.</span>
          </div>
        </div>
      </footer>
    </>
  );
}
