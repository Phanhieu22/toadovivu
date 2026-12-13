import Link from "next/link";
import { Suspense, cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, PenLine } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getPostBySlug as getPostBySlugUncached, listPublishedPosts } from "@/lib/db";
import type { Post } from "@/lib/types";
import { CATEGORY_LABEL, STATUS_LABEL } from "@/lib/types";
import { cn, docToText } from "@/lib/utils";
import { PostArticle } from "@/components/post/post-article";
import { PostCard } from "@/components/post/post-card";
import { ModerationButtons } from "@/components/admin/moderation-buttons";

/** Dùng chung kết quả truy vấn giữa generateMetadata và trang trong cùng một request */
const getPostBySlug = cache(getPostBySlugUncached);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Không tìm thấy bài viết · Vivu" };

  // Bài chưa xuất bản: không lộ nội dung qua metadata và không cho index
  if (post.status !== "published") {
    return { title: "Bài viết · Vivu", robots: { index: false, follow: false } };
  }

  const title = `${post.title} · Vivu`;
  const description =
    post.excerpt ||
    docToText(post.content, 160) ||
    [CATEGORY_LABEL[post.category], post.place_name, post.province].filter(Boolean).join(" · ");
  const images = post.cover_url ? [{ url: post.cover_url, alt: post.title }] : undefined;

  return {
    title,
    description,
    alternates: { canonical: `/posts/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description,
      url: `/posts/${post.slug}`,
      siteName: "Vivu",
      locale: "vi_VN",
      publishedTime: post.published_at ?? undefined,
      authors: post.author?.full_name ? [post.author.full_name] : undefined,
      images,
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title: post.title,
      description,
      images: images?.map((i) => i.url),
    },
  };
}

/** Ưu tiên bài cùng tỉnh, rồi cùng danh mục, cuối cùng là bài mới nhất */
async function getRelatedPosts(post: Post, limit = 3): Promise<Post[]> {
  const [sameProvince, sameCategory, latest] = await Promise.all([
    post.province
      ? listPublishedPosts({ province: post.province, excludeId: post.id, limit })
      : Promise.resolve([] as Post[]),
    listPublishedPosts({ category: post.category, excludeId: post.id, limit }),
    listPublishedPosts({ excludeId: post.id, limit }),
  ]);
  const seen = new Set<string>();
  const out: Post[] = [];
  for (const p of [...sameProvince, ...sameCategory, ...latest]) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
    if (out.length === limit) break;
  }
  return out;
}

export default function PostDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <PostDetailContent params={params} />
    </Suspense>
  );
}

async function PostDetailContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { profile } = await getCurrentUser();

  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const isAdmin = profile?.role === "admin";
  const isAuthor = Boolean(profile && post.author_id === profile.id);
  const canEdit = isAuthor || isAdmin;

  // Bảo vệ bài chưa xuất bản: chỉ tác giả hoặc admin mới xem được
  if (post.status !== "published" && !canEdit) {
    notFound();
  }

  const related = await getRelatedPosts(post);

  return (
    <div>
      {/* Thanh trạng thái & thao tác cho tác giả / admin */}
      {(post.status !== "published" || canEdit) && (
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
            <h2 className="mb-6 font-display text-2xl font-bold text-stone-900">
              {post.province && related.some((r) => r.province === post.province)
                ? `Khám phá thêm ở ${post.province}`
                : "Khám phá tiếp"}
            </h2>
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
  // Khớp với bố cục thật (link quay lại, header, ảnh bìa, cột chữ) để tránh nhảy layout
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Đang tải bài viết">
      <div className="mx-auto max-w-5xl px-5 pt-6">
        <div className="h-5 w-36 rounded bg-stone-100" />
      </div>
      <div className="mx-auto max-w-3xl px-5 pt-10 sm:pt-16">
        <div className="mx-auto h-4 w-32 rounded bg-stone-100" />
        <div className="mx-auto mt-4 h-10 w-4/5 rounded bg-stone-100 sm:h-12" />
        <div className="mx-auto mt-3 h-10 w-3/5 rounded bg-stone-100 sm:h-12" />
        <div className="mx-auto mt-6 h-8 w-64 rounded-full bg-stone-100" />
      </div>
      <div className="mx-auto mt-10 max-w-5xl sm:px-5">
        <div className="aspect-[16/9] w-full bg-stone-100 sm:rounded-2xl" />
      </div>
      <div className="mx-auto mt-10 max-w-[680px] space-y-3 px-5 pb-24">
        <div className="h-4 w-full rounded bg-stone-100" />
        <div className="h-4 w-full rounded bg-stone-100" />
        <div className="h-4 w-2/3 rounded bg-stone-100" />
      </div>
    </div>
  );
}
