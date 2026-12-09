import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, PenLine } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { SAMPLE_POSTS } from "@/lib/sample-posts";
import { STATUS_LABEL, type Post } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PostArticle } from "@/components/post/post-article";
import { PostCard, type CardPost } from "@/components/post/post-card";
import { ModerationButtons } from "@/components/admin/moderation-buttons";

export default function PostDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <PostDetailContent params={params} />
    </Suspense>
  );
}

async function PostDetailContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase, user, profile, configured } = await getCurrentUser();

  let post: Post | null = null;
  let isSample = false;

  if (configured) {
    const { data } = await supabase
      .from("posts")
      .select("*, author:profiles!posts_author_id_fkey(full_name, avatar_url)")
      .eq("slug", slug)
      .maybeSingle<Post>();
    post = data;
  }

  if (!post) {
    const sample = SAMPLE_POSTS.find((p) => p.slug === slug);
    if (sample) {
      post = sample;
      isSample = true;
    }
  }

  if (!post) notFound();

  const isAdmin = profile?.role === "admin";
  const isAuthor = Boolean(user && post.author_id === user.id);
  const canEdit = !isSample && (isAuthor || isAdmin);

  // Bài gợi ý cùng chuyên mục / tỉnh thành
  let related: CardPost[] = [];
  if (configured && !isSample) {
    const { data } = await supabase
      .from("posts")
      .select(
        "id, slug, title, excerpt, cover_url, category, province, place_name, published_at, author:profiles!posts_author_id_fkey(full_name, avatar_url)",
      )
      .eq("status", "published")
      .neq("id", post.id)
      .limit(3)
      .returns<CardPost[]>();
    related = data ?? [];
  } else {
    related = SAMPLE_POSTS.filter((p) => p.slug !== post!.slug).slice(0, 3);
  }

  return (
    <div>
      {/* Thanh trạng thái & thao tác cho tác giả / admin */}
      {(!isSample && (post.status !== "published" || canEdit)) && (
        <div className="border-b border-stone-200 bg-stone-50">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  post.status === "draft" && "bg-stone-200 text-stone-700",
                  post.status === "pending" && "bg-amber-100 text-amber-800",
                  post.status === "published" && "bg-emerald-100 text-emerald-800",
                  post.status === "rejected" && "bg-red-100 text-red-800",
                )}
              >
                {STATUS_LABEL[post.status]}
              </span>
              {post.status === "pending" && (
                <span className="text-xs text-stone-600">
                  Bài viết đang chờ quản trị viên duyệt trước khi hiển thị công khai.
                </span>
              )}
              {post.status === "rejected" && post.reject_reason && (
                <span className="text-xs text-red-700">Lý do từ chối: {post.reject_reason}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canEdit && (
                <Link
                  href={`/write/${post.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-stone-400"
                >
                  <PenLine className="h-3.5 w-3.5" /> Chỉnh sửa
                </Link>
              )}
              {isAdmin && <ModerationButtons postId={post.id} status={post.status} />}
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-5xl px-5 pt-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 transition hover:text-stone-900"
        >
          <ArrowLeft className="h-4 w-4" /> Quay lại khám phá
        </Link>
      </div>

      <PostArticle post={post} />

      {related.length > 0 && (
        <section className="border-t border-stone-200 bg-stone-50/60 py-16">
          <div className="mx-auto max-w-7xl px-5">
            <h2 className="mb-6 font-display text-2xl font-bold text-stone-900">Khám phá tiếp</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <PostCard key={item.id} post={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function ArticleSkeleton() {
  return (
    <div className="mx-auto max-w-3xl animate-pulse px-5 py-16">
      <div className="mx-auto h-4 w-32 rounded bg-stone-100" />
      <div className="mx-auto mt-4 h-12 w-4/5 rounded bg-stone-100" />
      <div className="mt-10 aspect-[16/9] w-full rounded-2xl bg-stone-100" />
    </div>
  );
}
