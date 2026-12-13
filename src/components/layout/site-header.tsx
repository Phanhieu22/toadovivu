import Link from "next/link";
import { Suspense } from "react";
import { PenLine } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { countFeedbacksByStatus, countPostsByStatus } from "@/lib/db";
import { NavigationScooterBar } from "./navigation-scooter-bar";
import { UserMenu } from "./user-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-5">
        <Link href="/" className="font-display text-[28px] font-extrabold tracking-tight">
          Vivu<span className="text-orange-600">.</span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-stone-600 sm:flex">
          <Link href="/" className="hover:text-stone-900">
            Khám phá
          </Link>
          <Link href="/?c=food" className="hover:text-stone-900">
            Ăn uống
          </Link>
          <Link href="/?c=travel" className="hover:text-stone-900">
            Du lịch
          </Link>
          <Link href="/feedback" className="hover:text-stone-900">
            Đóng góp ý kiến
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <Suspense fallback={<div className="h-9 w-28 animate-pulse rounded-full bg-stone-100" />}>
            <HeaderUser />
          </Suspense>
        </div>
      </div>
      <nav className="flex items-center gap-5 overflow-x-auto border-t border-stone-100 px-5 py-2 text-xs font-medium text-stone-600 sm:hidden">
        <Link href="/" className="shrink-0 hover:text-stone-900">
          Khám phá
        </Link>
        <Link href="/?c=food" className="shrink-0 hover:text-stone-900">
          Ăn uống
        </Link>
        <Link href="/?c=travel" className="shrink-0 hover:text-stone-900">
          Du lịch
        </Link>
        <Link href="/feedback" className="shrink-0 hover:text-stone-900">
          Đóng góp ý kiến
        </Link>
      </nav>
      <Suspense fallback={null}>
        <NavigationScooterBar />
      </Suspense>
    </header>
  );
}

async function HeaderUser() {
  const { profile } = await getCurrentUser();

  if (!profile) {
    return (
      <>
        <Link
          href="/login?next=/write"
          className="flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-400 hover:text-stone-900"
        >
          <PenLine className="h-4 w-4 text-orange-600" />
          <span className="hidden sm:inline">Viết review</span>
        </Link>
        <Link
          href="/login"
          className="rounded-full bg-stone-900 px-5 py-2 text-sm font-semibold text-white hover:bg-stone-800"
        >
          Đăng nhập
        </Link>
      </>
    );
  }

  let pending = 0;
  let unreadFeedback = 0;
  if (profile.role === "admin") {
    const [postCounts, feedbackCounts] = await Promise.all([
      countPostsByStatus(),
      countFeedbacksByStatus(),
    ]);
    pending = postCounts.pending;
    unreadFeedback = feedbackCounts.unread;
  }

  return (
    <>
      <Link
        href="/write"
        className="flex items-center gap-2 rounded-full bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-orange-700"
      >
        <PenLine className="h-4 w-4" />
        <span className="hidden sm:inline">Viết review</span>
      </Link>
      <UserMenu profile={profile} pending={pending} unreadFeedback={unreadFeedback} />
    </>
  );
}
