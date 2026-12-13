"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FileText, LogOut, MessageSquareHeart, ShieldCheck, Users } from "lucide-react";
import type { Profile } from "@/lib/types";

export function UserMenu({
  profile,
  pending,
  unreadFeedback = 0,
}: {
  profile: Profile;
  pending: number;
  unreadFeedback?: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const initial = (profile.full_name ?? profile.email ?? "?").charAt(0).toUpperCase();
  const totalAlerts = pending + unreadFeedback;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-stone-200 text-sm font-semibold ring-2 ring-white transition hover:ring-stone-200"
      >
        {profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          initial
        )}
      </button>
      {totalAlerts > 0 && (
        <span className="pointer-events-none absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold text-white">
          {totalAlerts}
        </span>
      )}

      {open && (
        <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl">
          <div className="border-b border-stone-100 px-4 py-3">
            <p className="truncate text-sm font-semibold">{profile.full_name}</p>
            <p className="truncate text-xs text-stone-500">{profile.email}</p>
            {profile.role === "admin" && (
              <span className="mt-1.5 inline-block rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                Admin
              </span>
            )}
          </div>
          <nav className="p-1.5 text-sm">
            <Link
              href="/me"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-stone-100"
            >
              <FileText className="h-4 w-4 text-stone-400" /> Bài viết của tôi
            </Link>
            {profile.role === "admin" && (
              <>
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-stone-100"
                >
                  <ShieldCheck className="h-4 w-4 text-stone-400" /> Duyệt bài
                  {pending > 0 && (
                    <span className="ml-auto rounded-full bg-orange-100 px-2 text-xs font-semibold text-orange-700">
                      {pending}
                    </span>
                  )}
                </Link>
                <Link
                  href="/admin/feedback"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-stone-100"
                >
                  <MessageSquareHeart className="h-4 w-4 text-stone-400" /> Ý kiến đóng góp
                  {unreadFeedback > 0 && (
                    <span className="ml-auto rounded-full bg-orange-100 px-2 text-xs font-semibold text-orange-700">
                      {unreadFeedback}
                    </span>
                  )}
                </Link>
                <Link
                  href="/admin/users"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-stone-100"
                >
                  <Users className="h-4 w-4 text-stone-400" /> Quản lý tài khoản
                </Link>
              </>
            )}
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-stone-100"
              >
                <LogOut className="h-4 w-4 text-stone-400" /> Đăng xuất
              </button>
            </form>
          </nav>
        </div>
      )}
    </div>
  );
}
