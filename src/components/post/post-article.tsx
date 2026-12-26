import { Clock, MapPin, Navigation } from "lucide-react";
import { optimizeImageUrl } from "@/container/media";
import type { Category, DocNode } from "@/lib/types";
import { CATEGORY_LABEL } from "@/lib/types";
import { formatDate, readingMinutes } from "@/lib/utils";
import { PostContent } from "./post-content";

export interface ArticleData {
  title: string;
  category: Category;
  province: string | null;
  place_name: string | null;
  address: string | null;
  cover_url: string | null;
  content: DocNode;
  published_at?: string | null;
  author?: { full_name: string | null; avatar_url: string | null } | null;
}

export function PostArticle({ post }: { post: ArticleData }) {
  const mapsUrl = post.place_name
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        [post.place_name, post.address, post.province].filter(Boolean).join(", "),
      )}`
    : null;
  const minutes = readingMinutes(post.content);

  return (
    <article className="vivu-article pb-24">
      <header className="mx-auto max-w-3xl px-5 pt-10 text-center sm:pt-16">
        <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-orange-600">
          <span>{CATEGORY_LABEL[post.category]}</span>
          {post.province && (
            <>
              <span className="text-stone-300">•</span>
              <span>{post.province}</span>
            </>
          )}
        </div>
        <h1 className="mt-4 font-display text-4xl font-bold leading-[1.15] tracking-tight text-stone-900 sm:text-5xl">
          {post.title || "Chưa có tiêu đề"}
        </h1>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-stone-500">
          {post.author && (
            <span className="flex items-center gap-2.5">
              {post.author.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={post.author.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="h-8 w-8 rounded-full bg-stone-200" />
              )}
              <span className="font-medium text-stone-800">{post.author.full_name ?? "Ẩn danh"}</span>
            </span>
          )}
          {post.published_at && (
            <>
              {post.author && <span className="text-stone-300" aria-hidden>•</span>}
              <time dateTime={new Date(post.published_at).toISOString()}>{formatDate(post.published_at)}</time>
            </>
          )}
          {(post.author || post.published_at) && <span className="text-stone-300" aria-hidden>•</span>}
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden /> {minutes} phút đọc
          </span>
        </div>
      </header>

      {post.cover_url && (
        <div className="mx-auto mt-10 max-w-5xl px-0 sm:px-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={optimizeImageUrl(post.cover_url, "cover")}
            alt={post.title}
            fetchPriority="high"
            loading="eager"
            decoding="async"
            className="aspect-[16/9] w-full bg-stone-100 object-cover sm:rounded-2xl"
          />
        </div>
      )}

      <div className="mx-auto max-w-[680px] px-5">
        {post.place_name && (
          <div className="mt-10 flex flex-col gap-4 rounded-2xl border border-stone-200 bg-stone-50 p-5 sm:flex-row sm:items-start">
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-600">
                <MapPin className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-stone-900">{post.place_name}</p>
                <p className="mt-0.5 text-sm text-stone-500">
                  {[post.address, post.province].filter(Boolean).join(", ")}
                </p>
              </div>
            </div>
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-sm font-medium text-stone-700 shadow-sm ring-1 ring-stone-200 hover:ring-stone-300 sm:py-1.5"
              >
                <Navigation className="h-3.5 w-3.5" /> Chỉ đường
              </a>
            )}
          </div>
        )}

        <div className="mt-10">
          <PostContent doc={post.content} />
        </div>
      </div>
    </article>
  );
}
