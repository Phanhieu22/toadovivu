import { NextResponse } from "next/server";
import { upsertUser } from "@/lib/db";
import { SESSION_COOKIE, sessionCookieOptions, signSessionToken } from "@/lib/session";

/**
 * Đăng nhập nhanh phục vụ môi trường phát triển (NODE_ENV !== 'production')
 * để bạn kiểm thử ngay luồng Client viết bài -> Admin duyệt bài mà chưa cần tạo Google OAuth key.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 });
  }

  const form = await request.formData();
  const role = form.get("role") === "admin" ? "admin" : "client";
  let next = String(form.get("next") ?? "/");
  if (!next.startsWith("/")) next = "/";

  const profile =
    role === "admin"
      ? await upsertUser({
          email: "admin@vivu.local",
          full_name: "Quản trị viên Vivu",
          avatar_url: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&q=80",
          forceRole: "admin",
        })
      : await upsertUser({
          email: "reviewer@vivu.local",
          full_name: "Hải Đăng (Reviewer)",
          avatar_url: "https://images.unsplash.com/photo-1527980965255-d3b416303d12?w=200&q=80",
          defaultRole: "client",
        });

  const jwt = await signSessionToken({
    sub: profile.id,
    email: profile.email ?? "",
    role: profile.role,
  });

  const response = NextResponse.redirect(new URL(next, request.url), { status: 303 });
  response.cookies.set(SESSION_COOKIE, jwt, sessionCookieOptions());
  return response;
}
