import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AlertTriangle, Eye, MapPin, PenLine, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORY_LABEL, STATUS_LABEL, type Post, type PostStatus } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { DeletePostButton } from "@/components/post/delete-post-button";

export const metadata = { title: "Bài viết của tôi · Vivu" };

const TABS: { value: PostStatus | "all"; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "published", label: "Đã đăng" },
  { value: "pending", label: "Chờ duyệt" },
  { value: "draft", label: "Bản nháp" },
  { value: "rejected", label: "Bị từ chối" },
];

export default function MyPostsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return (
    <Suspense fallback={<MyPostsSkeleton />}>
      <MyPostsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MyPostsContent({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status: rawStatus } = await searchParams;
  const { supabase, user, profile, configured } = await getCurrentUser();

  if (!configured) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-stone-900">Chưa kết nối Supabase</h1>
        <p className="mt-3 text-sm text-stone-600">
          Hãy cấu hình <code className="rounded bg-stone-100 px-1.5 py-0.5">.env.local</code> theo file{" "}
          <code className="rounded bg-stone-100 px-1.5 py-0.5">.env.example</code> để đăng nhập Google và quản lý bài viết cá nhân.
        </p>
        <Link
          href="/write"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <PenLine className="h-4 w-4" /> Trải nghiệm màn hình viết bài
        </Link>
      </main>
    );
  }

  if (!user) redirect("/login?next=/me");

  const { data } = await supabase
    .from("posts")
    .select("*")
    .eq("author_id", user.id)
    .order("updated_at", { ascending: false })
    .returns<Post[]>();

  const allPosts = data ?? [];
  const activeTab: PostStatus | "all" =
    rawStatus === "published" || rawStatus === "pending" || rawStatus === "draft" || rawStatus === "rejected"
      ? rawStatus
      : "all";

  const filtered = activeTab === "all" ? allPosts : allPosts.filter((p) => p.status === activeTab);

  const countOf = (tab: PostStatus | "all") =>
    tab === "all" ? allPosts.length : allPosts.filter((p) => p.status === tab).length;

  return (
    <main className="mx-auto max-w-5xl px-5 pb-24 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">Trang tác giả</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-stone-900 sm:text-4xl">
            Bài viết của {profile?.full_name ?? "bạn"}
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Theo dõi trạng thái kiểm duyệt, chỉnh sửa bản nháp hoặc cập nhật bài review đã đăng.
          </p>
        </div>

        <Link
          href="/write"
          className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-stone-800"
        >
          <Plus className="h-4 w-4" /> Viết bài mới
        </Link>
      </div>

      {/* Filter tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = activeTab === t.value;
          const cnt = countOf(t.value);
          return (
            <Link
              key={t.value}
              href={t.value === "all" ? "/me" : `/me?status=${t.value}`}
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
                  "rounded-full px-2 py-0.5 text-xs",
                  active ? "bg-white/20 text-white" : "bg-white text-stone-600",
                )}
              >
                {cnt}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Post list */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-stone-200 px-6 py-16 text-center">
          <p className="font-display text-xl font-bold text-stone-800">Chưa có bài viết nào ở mục này</p>
          <p className="mt-1.5 text-sm text-stone-500">
            Bắt đầu ghi lại hành trình du lịch và những quán ăn tâm đắc của bạn ngay hôm nay.
          </p>
          <Link
            href="/write"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
          >
            <PenLine className="h-4 w-4" /> Bắt đầu viết
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {filtered.map((post) => (
            <div
              key={post.id}
              className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-4 transition hover:border-stone-300 sm:flex-row sm:items-center"
            >
              <Link
                href={`/write/${post.id}`}
                className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-stone-100 sm:w-48"
              >
                {post.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.cover_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-stone-400">Chưa có ảnh bìa</div>
                )}
              </Link>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      post.status === "draft" && "bg-stone-100 text-stone-600",
                      post.status === "pending" && "bg-amber-100 text-amber-800",
                      post.status === "published" && "bg-emerald-100 text-emerald-800",
                      post.status === "rejected" && "bg-red-100 text-red-700",
                    )}
                  >
                    {STATUS_LABEL[post.status]}
                  </span>
                  <span className="text-xs font-medium text-orange-600">{CATEGORY_LABEL[post.category]}</span>
                  <span className="text-xs text-stone-400">· Cập nhật {formatDate(post.updated_at)}</span>
                </div>

                <Link
                  href={`/write/${post.id}`}
                  className="mt-1.5 block font-display text-xl font-bold text-stone-900 hover:text-orange-700"
                >
                  {post.title || "Bản nháp chưa đặt tiêu đề"}
                </Link>

                {(post.place_name || post.province) && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-stone-500">
                    <MapPin className="h-3.5 w-3.5 text-orange-600" />
                    {[post.place_name, post.province].filter(Boolean).join(" · ")}
                  </p>
                )}

                {post.status === "rejected" && post.reject_reason && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      <b>Góp ý từ Admin:</b> {post.reject_reason}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                <Link
                  href={`/write/${post.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  {post.status === "rejected" ? "Sửa & Gửi lại" : "Chỉnh sửa"}
                </Link>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/posts/${post.slug}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-stone-200 px-3 text-xs font-medium text-stone-600 hover:border-stone-300 hover:text-stone-900"
                  >
                    <Eye className="h-3.5 w-3.5" /> Xem
                  </Link>
                  <DeletePostButton postId={post.id} title={post.title} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

function MyPostsSkeleton() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse px-5 py-12">
      <div className="h-10 w-64 rounded bg-stone-100" />
      <div className="mt-8 space-y-4">
        <div className="h-36 rounded-2xl bg-stone-100" />
        <div className="h-36 rounded-2xl bg-stone-100" />
      </div>
    </div>
  );
}
