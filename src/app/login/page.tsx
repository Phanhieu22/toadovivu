import Link from "next/link";
import { Suspense } from "react";
import { isGoogleOAuthConfigured } from "@/lib/auth";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";

export const metadata = { title: "Đăng nhập · Vivu" };

const IMAGES = [
  "https://images.unsplash.com/photo-1528127269322-539801943592?w=900&q=80",
  "https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=900&q=80",
  "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=900&q=80",
];

export default function LoginPage() {
  const googleConfigured = isGoogleOAuthConfigured();
  const isDev = process.env.NODE_ENV !== "production";

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-stone-900 lg:block">
        <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1 opacity-90">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMAGES[0]} alt="" className="row-span-2 h-full w-full object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMAGES[1]} alt="" className="h-full w-full object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMAGES[2]} alt="" className="h-full w-full object-cover" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <p className="font-display text-4xl font-bold leading-tight">
            Mỗi chuyến đi là một câu chuyện.
            <br />
            Mỗi món ngon là một kỷ niệm.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
          <Link href="/" className="font-display text-3xl font-extrabold tracking-tight">
            Vivu<span className="text-orange-600">.</span>
          </Link>
          <h1 className="mt-10 font-display text-2xl font-bold text-stone-900">Chào mừng bạn</h1>
          <p className="mt-2 text-stone-500">
            Đăng nhập để viết review về những quán ăn ngon và điểm đến thú vị khắp Việt Nam.
          </p>
          <div className="mt-8">
            <Suspense fallback={<div className="h-12 animate-pulse rounded-full bg-stone-100" />}>
              <GoogleSignInButton googleConfigured={googleConfigured} isDev={isDev} />
            </Suspense>
          </div>
          <p className="mt-6 text-xs leading-relaxed text-stone-400">
            Bài viết của bạn sẽ được đội ngũ biên tập duyệt trước khi xuất bản.
          </p>
        </div>
      </div>
    </div>
  );
}
