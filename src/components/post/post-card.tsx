import Link from "next/link";
import { MapPin } from "lucide-react";
import { optimizeImageUrl } from "@/container/media";
import type { Post } from "@/lib/types";
import { CATEGORY_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

export type CardPost = Pick<
  Post,
  "id" | "slug" | "title" | "excerpt" | "cover_url" | "category" | "province" | "place_name" | "published_at" | "author"
>;

export function PostCard({ post, size = "md" }: { post: CardPost; size?: "md" | "lg" }) {
  return (
    <Link
      href={`/posts/${post.slug}`}
      className={cn(
        "group relative block overflow-hidden rounded-2xl bg-stone-200",
        size === "lg" ? "aspect-[4/5] sm:aspect-auto sm:h-full" : "aspect-[4/5]",
      )}
    >
      {post.cover_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={optimizeImageUrl(post.cover_url, size === "lg" ? "hero" : "card")}
          alt={post.title}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-orange-200 to-stone-300" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

      <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-stone-800 backdrop-blur">
        {CATEGORY_LABEL[post.category]}
      </span>

      <div className="absolute inset-x-0 bottom-0 p-5 text-white">
        {post.place_name && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-white/80">
            <MapPin className="h-3.5 w-3.5" />
            {post.place_name}
            {post.province ? ` · ${post.province}` : ""}
          </p>
        )}
        <h3
          className={cn(
            "mt-1.5 font-display font-bold leading-snug",
            size === "lg" ? "text-2xl sm:text-4xl" : "text-xl",
          )}
        >
          {post.title}
        </h3>
        {size === "lg" && post.excerpt && (
          <p className="mt-3 line-clamp-2 hidden max-w-xl text-sm text-white/80 sm:block">{post.excerpt}</p>
        )}
        {post.author && (
          <div className="mt-3 flex items-center gap-2 text-xs text-white/80">
            {post.author.avatar_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={post.author.avatar_url} alt="" className="h-5 w-5 rounded-full" referrerPolicy="no-referrer" />
            )}
            {post.author.full_name}
          </div>
        )}
      </div>
    </Link>
  );
}
