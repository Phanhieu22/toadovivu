import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  Clock,
  Inbox,
  Mail,
  MessageSquareHeart,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import {
  countFeedbacksByStatus,
  countLoggedInUsersByRole,
  countPostsByStatus,
  listFeedbacks,
} from "@/lib/db";
import {
  FEEDBACK_TOPIC_LABEL,
  type FeedbackStatus,
  type FeedbackTopic,
} from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";
import { AdminNav } from "@/components/admin/admin-nav";
import {
  FeedbackActionButtons,
  MarkAllFeedbackReadButton,
} from "@/components/admin/feedback-action-buttons";

export const metadata = { title: "Ý kiến đóng góp · Admin Vivu" };

const STATUS_TABS: { value: "all" | FeedbackStatus; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "unread", label: "Chưa đọc" },
  { value: "read", label: "Đã đọc" },
];

const TOPIC_FILTERS: { value: "all" | FeedbackTopic; label: string }[] = [
  { value: "all", label: "Mọi chủ đề" },
  { value: "general", label: FEEDBACK_TOPIC_LABEL.general },
  { value: "feature", label: FEEDBACK_TOPIC_LABEL.feature },
  { value: "content", label: FEEDBACK_TOPIC_LABEL.content },
  { value: "bug", label: FEEDBACK_TOPIC_LABEL.bug },
  { value: "other", label: FEEDBACK_TOPIC_LABEL.other },
];

const VALID_TOPICS: FeedbackTopic[] = ["general", "feature", "content", "bug", "other"];

export default function AdminFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; topic?: string; q?: string }>;
}) {
  return (
    <Suspense fallback={<AdminFeedbackSkeleton />}>
      <AdminFeedbackContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminFeedbackContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; topic?: string; q?: string }>;
}) {
  const { status: rawStatus, topic: rawTopic, q: rawQuery } = await searchParams;
  const { profile } = await getCurrentUser();
  if (!profile) redirect("/login?next=/admin/feedback");

  if (profile.role !== "admin") {
    return (
      <main className="mx-auto max-w-xl px-5 py-20">
        <div className="rounded-3xl border border-stone-200 bg-stone-50 p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-stone-900">
            Khu vực dành cho Admin
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Chỉ Quản trị viên mới có quyền đọc ý kiến đóng góp của người xem. Tài khoản{" "}
            <b>{profile.email}</b> hiện đang có quyền <b>Client</b>.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800"
          >
            Về trang chủ
          </Link>
        </div>
      </main>
    );
  }

  const activeStatus: "all" | FeedbackStatus =
    rawStatus === "unread" || rawStatus === "read" ? rawStatus : "all";
  const activeTopic: "all" | FeedbackTopic = VALID_TOPICS.includes(rawTopic as FeedbackTopic)
    ? (rawTopic as FeedbackTopic)
    : "all";
  const query = (rawQuery ?? "").trim();

  const [feedbackCounts, feedbacks, postCounts, userStats] = await Promise.all([
    countFeedbacksByStatus(),
    listFeedbacks({
      status: activeStatus === "all" ? undefined : activeStatus,
      topic: activeTopic === "all" ? undefined : activeTopic,
      query: query || undefined,
      limit: 100,
    }),
    countPostsByStatus(),
    countLoggedInUsersByRole(),
  ]);

  function buildHref(next: {
    status?: "all" | FeedbackStatus;
    topic?: "all" | FeedbackTopic;
    q?: string;
  }) {
    const sp = new URLSearchParams();
    const s = next.status ?? activeStatus;
    const t = next.topic ?? activeTopic;
    const qVal = next.q !== undefined ? next.q : query;
    if (s !== "all") sp.set("status", s);
    if (t !== "all") sp.set("topic", t);
    if (qVal) sp.set("q", qVal);
    const qs = sp.toString();
    return qs ? `/admin/feedback?${qs}` : "/admin/feedback";
  }

  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-orange-600">
            <ShieldCheck className="h-4 w-4" /> Bàn biên tập Admin
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-stone-900 sm:text-4xl">
            Hộp thư đóng góp ý kiến
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Tất cả góp ý, đề xuất tính năng và phản hồi từ người xem Vivu (chỉ hiển thị cho Quản trị viên).
          </p>
        </div>

        <MarkAllFeedbackReadButton unreadCount={feedbackCounts.unread} />
      </div>

      <AdminNav
        active="feedback"
        pendingPosts={postCounts.pending}
        totalUsers={userStats.total}
        unreadFeedbacks={feedbackCounts.unread}
      />

      {/* Bộ lọc trạng thái & tìm kiếm */}
      <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((t) => {
            const active = activeStatus === t.value;
            const count =
              t.value === "all"
                ? feedbackCounts.total
                : t.value === "unread"
                  ? feedbackCounts.unread
                  : feedbackCounts.read;
            return (
              <Link
                key={t.value}
                href={buildHref({ status: t.value })}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition",
                  active
                    ? "bg-stone-900 text-white"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900",
                )}
              >
                {t.label}
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold",
                    active
                      ? "bg-white/20 text-white"
                      : t.value === "unread" && feedbackCounts.unread > 0
                        ? "bg-orange-600 text-white"
                        : "bg-white text-stone-600",
                  )}
                >
                  {count}
                </span>
              </Link>
            );
          })}
        </div>

        <form
          action="/admin/feedback"
          method="get"
          className="relative flex w-full max-w-xs items-center"
        >
          {activeStatus !== "all" && <input type="hidden" name="status" value={activeStatus} />}
          {activeTopic !== "all" && <input type="hidden" name="topic" value={activeTopic} />}
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-stone-400" />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Tìm nội dung, tên, email…"
            className="w-full rounded-full border border-stone-200 bg-white py-2 pl-9 pr-9 text-sm text-stone-800 outline-none transition focus:border-stone-400"
          />
          {query && (
            <Link
              href={buildHref({ q: "" })}
              title="Xoá tìm kiếm"
              className="absolute right-3 text-stone-400 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </Link>
          )}
        </form>
      </div>

      {/* Bộ lọc theo chủ đề */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {TOPIC_FILTERS.map((tf) => {
          const active = activeTopic === tf.value;
          return (
            <Link
              key={tf.value}
              href={buildHref({ topic: tf.value })}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition",
                active
                  ? "border-orange-300 bg-orange-50 text-orange-800"
                  : "border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900",
              )}
            >
              {tf.label}
            </Link>
          );
        })}
      </div>

      {/* Danh sách ý kiến */}
      {feedbacks.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-stone-200 px-6 py-20 text-center">
          <Inbox className="mx-auto h-10 w-10 text-stone-400" />
          <p className="mt-3 font-display text-2xl font-bold text-stone-800">
            {query || activeStatus !== "all" || activeTopic !== "all"
              ? "Không có ý kiến nào khớp bộ lọc"
              : "Chưa có ý kiến đóng góp nào"}
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Khi người xem gửi góp ý từ mục{" "}
            <Link href="/feedback" className="font-medium text-orange-600 hover:underline">
              Đóng góp ý kiến
            </Link>
            , nội dung sẽ xuất hiện ngay tại đây.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {feedbacks.map((item) => {
            const isUnread = item.status === "unread";
            const displayName =
              item.sender_name || item.user?.full_name || "Người xem ẩn danh";
            const displayEmail = item.sender_email || item.user?.email || null;
            const avatarUrl = item.user?.avatar_url ?? null;
            const initial = displayName.trim().charAt(0).toUpperCase() || "?";

            return (
              <article
                key={item.id}
                className={cn(
                  "rounded-2xl border p-5 shadow-2xs transition",
                  isUnread
                    ? "border-orange-200 bg-orange-50/25 ring-1 ring-orange-100"
                    : "border-stone-200 bg-white hover:border-stone-300",
                )}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-stone-200 text-sm font-bold text-stone-700 ring-2 ring-white">
                      {avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatarUrl}
                          alt=""
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        initial
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-stone-900">{displayName}</span>

                        {isUnread && (
                          <span className="rounded-full bg-orange-600 px-2 py-0.5 text-[11px] font-bold text-white">
                            Mới
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                          <MessageSquareHeart className="h-3 w-3 text-orange-600" />
                          {FEEDBACK_TOPIC_LABEL[item.topic]}
                        </span>

                        {item.user_id ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                            <UserCheck className="h-3 w-3" />
                            Thành viên
                          </span>
                        ) : (
                          <span className="rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-500">
                            Khách xem
                          </span>
                        )}

                        {item.rating !== null && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                            title={`Đánh giá ${item.rating}/5 sao`}
                          >
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <Star
                                key={idx}
                                className={cn(
                                  "h-3 w-3",
                                  idx < (item.rating ?? 0)
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-stone-300",
                                )}
                              />
                            ))}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                        {displayEmail && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3.5 w-3.5 text-stone-400" />
                            {displayEmail}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-stone-400">
                          <Clock className="h-3.5 w-3.5" />
                          Gửi lúc {formatDateTime(item.created_at)}
                        </span>
                        {item.read_at && item.status === "read" && (
                          <span className="text-stone-400">
                            · Đã đọc {formatDateTime(item.read_at)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 pl-13 sm:pl-0">
                    <FeedbackActionButtons
                      feedbackId={item.id}
                      status={item.status}
                      replyEmail={displayEmail}
                      senderName={item.sender_name || item.user?.full_name}
                    />
                  </div>
                </div>

                <div className="mt-4 whitespace-pre-wrap rounded-xl border border-stone-100 bg-white/90 px-4 py-3.5 text-sm leading-relaxed text-stone-800">
                  {item.message}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

function AdminFeedbackSkeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-5 py-12">
      <div className="h-10 w-80 rounded bg-stone-100" />
      <div className="mt-8 space-y-4">
        <div className="h-36 rounded-2xl bg-stone-100" />
        <div className="h-36 rounded-2xl bg-stone-100" />
        <div className="h-36 rounded-2xl bg-stone-100" />
      </div>
    </div>
  );
}
