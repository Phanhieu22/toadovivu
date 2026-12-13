import Link from "next/link";
import { FileCheck2, MessageSquareHeart, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export function AdminNav({
  active,
  pendingPosts = 0,
  totalUsers,
  unreadFeedbacks = 0,
}: {
  active: "posts" | "users" | "feedback";
  pendingPosts?: number;
  totalUsers?: number;
  unreadFeedbacks?: number;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-stone-200 pb-4">
      <Link
        href="/admin"
        className={cn(
          "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition",
          active === "posts"
            ? "bg-orange-600 text-white shadow-2xs"
            : "bg-stone-100 text-stone-700 hover:bg-stone-200/80 hover:text-stone-900",
        )}
      >
        <FileCheck2 className="h-4 w-4" />
        Kiểm duyệt bài viết
        {pendingPosts > 0 && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-bold",
              active === "posts" ? "bg-white/20 text-white" : "bg-orange-600 text-white",
            )}
          >
            {pendingPosts}
          </span>
        )}
      </Link>

      <Link
        href="/admin/feedback"
        className={cn(
          "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition",
          active === "feedback"
            ? "bg-orange-600 text-white shadow-2xs"
            : "bg-stone-100 text-stone-700 hover:bg-stone-200/80 hover:text-stone-900",
        )}
      >
        <MessageSquareHeart className="h-4 w-4" />
        Ý kiến đóng góp
        {unreadFeedbacks > 0 && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-bold",
              active === "feedback" ? "bg-white/20 text-white" : "bg-orange-600 text-white",
            )}
          >
            {unreadFeedbacks}
          </span>
        )}
      </Link>

      <Link
        href="/admin/users"
        className={cn(
          "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition",
          active === "users"
            ? "bg-orange-600 text-white shadow-2xs"
            : "bg-stone-100 text-stone-700 hover:bg-stone-200/80 hover:text-stone-900",
        )}
      >
        <Users className="h-4 w-4" />
        Quản lý tài khoản
        {typeof totalUsers === "number" && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-bold",
              active === "users" ? "bg-white/20 text-white" : "bg-white text-stone-600",
            )}
          >
            {totalUsers}
          </span>
        )}
      </Link>
    </div>
  );
}
