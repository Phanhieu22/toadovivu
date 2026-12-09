import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock, ExternalLink, Images, MapPin, PenLine, ShieldAlert, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORY_LABEL, STATUS_LABEL, type Post, type PostStatus } from "@/lib/types";
import { cn, docImages, formatDate } from "@/lib/utils";
import { ModerationButtons } from "@/components/admin/moderation-buttons";
import { AdminPreviewDrawer } from "@/components/admin/admin-preview-drawer";

export const metadata = { title: "Quản trị & Duyệt bài · Vivu" };

const TABS: { value: Exclude<PostStatus, "draft">; label: string }[] = [
  { value: "pending", label: "Chờ duyệt" },
  { value: "published", label: "Đã đăng" },
  { value: "rejected", label: "Đã từ chối" },
];

export default function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminContent({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: rawTab } = await searchParams;
  const { supabase, user, profile, configured } = await getCurrentUser();

  if (!configured) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-20 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-orange-600" />
        <h1 className="mt-4 font-display text-3xl font-bold text-stone-900">Chưa kết nối Supabase</h1>
        <p className="mt-2 text-sm text-stone-600">
          Hãy thiết lập <code className="rounded bg-stone-100 px-1.5 py-0.5">.env.local</code> và chạy{" "}
          <code className="rounded bg-stone-100 px-1.5 py-0.5">supabase/schema.sql</code> để kích hoạt phân quyền Admin & duyệt bài.
        </p>
      </main>
    );
  }

  if (!user) redirect("/login?next=/admin");

  if (profile?.role !== "admin") {
    return (
      <main className="mx-auto max-w-xl px-5 py-20">
        <div className="rounded-3xl border border-stone-200 bg-stone-50 p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-stone-900">Khu vực dành cho Admin</h1>
          <p className="mt-2 text-sm text-stone-600">
            Tài khoản <b>{profile?.email ?? user.email}</b> hiện đang có quyền <b>Client</b>. Để nâng tài khoản này lên Admin, chạy câu lệnh sau trong Supabase SQL Editor:
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl bg-stone-900 p-4 text-left text-xs text-stone-100">
            <code>{`update public.profiles\nset role = 'admin'\nwhere email = '${profile?.email ?? user.email}';`}</code>
          </pre>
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

  const activeTab: Exclude<PostStatus, "draft"> =
    rawTab === "published" || rawTab === "rejected" ? rawTab : "pending";

  const [pendingCountRes, publishedCountRes, rejectedCountRes, postsRes] = await Promise.all([
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "rejected"),
    supabase
      .from("posts")
      .select("*, author:profiles!posts_author_id_fkey(full_name, avatar_url)")
      .eq("status", activeTab)
      .order(activeTab === "pending" ? "submitted_at" : "updated_at", { ascending: activeTab === "pending" })
      .limit(50)
      .returns<Post[]>(),
  ]);

  const counts: Record<Exclude<PostStatus, "draft">, number> = {
    pending: pendingCountRes.count ?? 0,
    published: publishedCountRes.count ?? 0,
    rejected: rejectedCountRes.count ?? 0,
  };

  const posts = postsRes.data ?? [];

  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-8">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-orange-600">
            <ShieldCheck className="h-4 w-4" /> Bàn biên tập Admin
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-stone-900 sm:text-4xl">
            Kiểm duyệt bài viết cộng đồng
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Xem trước toàn bộ nội dung & bố cục ảnh Instagram trước khi xuất bản lên trang chủ Vivu.
          </p>
        </div>

        <Link
          href="/write"
          className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800"
        >
          <PenLine className="h-4 w-4" /> Admin viết bài (đăng ngay)
        </Link>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = activeTab === t.value;
          return (
            <Link
              key={t.value}
              href={`/admin?tab=${t.value}`}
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
                    : t.value === "pending" && counts.pending > 0
                      ? "bg-orange-600 text-white"
                      : "bg-white text-stone-600",
                )}
              >
                {counts[t.value]}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Queue */}
      {posts.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-stone-200 px-6 py-20 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <p className="mt-3 font-display text-2xl font-bold text-stone-800">
            {activeTab === "pending" ? "Không còn bài nào chờ duyệt!" : "Danh sách trống"}
          </p>
          <p className="mt-1 text-sm text-stone-500">
            {activeTab === "pending"
              ? "Tất cả bài review cộng đồng gửi lên đã được xử lý."
              : "Chưa có bài viết nào ở trạng thái này."}
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {posts.map((post) => {
            const imgs = Array.from(new Set([post.cover_url, ...docImages(post.content)].filter(Boolean) as string[]));
            return (
              <div
                key={post.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs transition hover:border-stone-300"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1">
                    {/* Meta */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                      <span className="rounded-full bg-orange-50 px-2.5 py-0.5 font-semibold text-orange-700">
                        {CATEGORY_LABEL[post.category]}
                      </span>
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-medium text-stone-700">
                        {STATUS_LABEL[post.status]}
                      </span>
                      {post.author && (
                        <span className="flex items-center gap-1.5 font-medium text-stone-700">
                          {post.author.avatar_url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={post.author.avatar_url}
                              alt=""
                              className="h-4 w-4 rounded-full"
                              referrerPolicy="no-referrer"
                            />
                          )}
                          {post.author.full_name ?? "Tác giả"}
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-stone-400">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDate(post.submitted_at ?? post.updated_at)}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-2xl font-bold text-stone-900">
                      {post.title || "Chưa có tiêu đề"}
                    </h2>

                    {(post.place_name || post.province) && (
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-stone-600">
                        <MapPin className="h-4 w-4 text-orange-600" />
                        {[post.place_name, post.address, post.province].filter(Boolean).join(" · ")}
                      </p>
                    )}

                    {post.excerpt && <p className="mt-2 line-clamp-2 text-sm text-stone-600">{post.excerpt}</p>}

                    {post.status === "rejected" && post.reject_reason && (
                      <p className="mt-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-700">
                        <b>Lý do từ chối:</b> {post.reject_reason}
                      </p>
                    )}

                    {/* Image strip preview */}
                    {imgs.length > 0 && (
                      <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
                        {imgs.slice(0, 6).map((src, idx) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={idx}
                            src={src}
                            alt=""
                            className="h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-stone-200"
                          />
                        ))}
                        {imgs.length > 6 && (
                          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xs font-semibold text-stone-600">
                            +{imgs.length - 6}
                          </span>
                        )}
                        <span className="ml-2 flex items-center gap-1 text-xs text-stone-400">
                          <Images className="h-3.5 w-3.5" /> {imgs.length} ảnh
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-col items-start gap-2.5 lg:items-end">
                    <ModerationButtons postId={post.id} status={post.status} />
                    <div className="flex flex-wrap items-center gap-2">
                      <AdminPreviewDrawer post={post} />
                      <Link
                        href={`/posts/${post.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:border-stone-300 hover:text-stone-900"
                      >
                        Mở trang <ExternalLink className="h-3 w-3" />
                      </Link>
                      <Link
                        href={`/write/${post.id}`}
                        className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:border-stone-300 hover:text-stone-900"
                      >
                        <PenLine className="h-3 w-3" /> Sửa
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}

function AdminSkeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-5 py-12">
      <div className="h-10 w-80 rounded bg-stone-100" />
      <div className="mt-8 space-y-4">
        <div className="h-44 rounded-2xl bg-stone-100" />
        <div className="h-44 rounded-2xl bg-stone-100" />
      </div>
    </div>
  );
}
