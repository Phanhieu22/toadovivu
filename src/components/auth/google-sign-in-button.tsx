"use client";

import { useSearchParams } from "next/navigation";
import { ShieldCheck, UserCheck } from "lucide-react";

export function GoogleSignInButton({
  googleConfigured,
  isDev,
}: {
  googleConfigured: boolean;
  isDev: boolean;
}) {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";
  const error = searchParams.get("error");

  const googleHref = `/api/auth/google?next=${encodeURIComponent(next)}`;

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
          {error === "google_not_configured" ? (
            <>
              <b>Chưa cấu hình Google OAuth.</b> Điền{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5">GOOGLE_CLIENT_ID</code> và{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5">GOOGLE_CLIENT_SECRET</code> (miễn phí trên Google Cloud Console) vào{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5">.env.local</code>. Trong lúc dev, bạn có thể dùng nút đăng nhập nhanh bên dưới!
            </>
          ) : (
            <>Đăng nhập Google không thành công ({error}). Vui lòng thử lại.</>
          )}
        </div>
      )}

      <a
        href={googleHref}
        className="flex w-full items-center justify-center gap-3 rounded-full border border-stone-300 bg-white px-6 py-3.5 text-[15px] font-semibold text-stone-800 shadow-xs transition hover:border-stone-400 hover:shadow-sm"
      >
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Tiếp tục với Google
      </a>

      {!googleConfigured && !error && (
        <p className="text-center text-xs text-stone-400">
          Google OAuth hoàn toàn miễn phí — thêm Client ID vào <code>.env.local</code> khi triển khai thật.
        </p>
      )}

      {isDev && (
        <div className="pt-2">
          <div className="relative flex items-center py-2">
            <div className="grow border-t border-stone-200" />
            <span className="mx-3 shrink text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Đăng nhập nhanh (Dev Local)
            </span>
            <div className="grow border-t border-stone-200" />
          </div>

          <form action="/api/auth/dev-login" method="post" className="mt-3 grid grid-cols-2 gap-2.5">
            <input type="hidden" name="next" value={next} />
            <button
              type="submit"
              name="role"
              value="client"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-stone-100"
            >
              <UserCheck className="h-4 w-4 text-orange-600" />
              Vào vai Client
            </button>
            <button
              type="submit"
              name="role"
              value="admin"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-stone-800"
            >
              <ShieldCheck className="h-4 w-4 text-orange-400" />
              Vào vai Admin
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
