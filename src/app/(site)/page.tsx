import Link from "next/link";
import { Suspense } from "react";
import { Camera, PenLine, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { SAMPLE_POSTS } from "@/lib/sample-posts";
import type { Post } from "@/lib/types";
import { PostCard, type CardPost } from "@/components/post/post-card";
import { FilterBar } from "@/components/home/filter-bar";

interface SearchParams {
  c?: string;
  p?: string;
  q?: string;
}

export default function HomePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <main className="mx-auto max-w-7xl px-5 pb-24 pt-10 sm:pt-14">
      {/* Editorial Hero Heading */}
      <section className="flex flex-col justify-between gap-6 border-b border-stone-200 pb-10 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-orange-700">
            <Camera className="h-3.5 w-3.5" /> Tạp chí Du lịch · Ẩm thực · Nhiếp ảnh
          </p>
          <h1 className="mt-4 font-display text-4xl font-bold leading-[1.12] tracking-tight text-stone-900 sm:text-5xl lg:text-[54px]">
            Khám phá quán ngon và điểm đến đẹp khắp Việt Nam.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-stone-600 sm:text-lg">
            Những câu chuyện chân thực và khung hình sống động được chia sẻ bởi cộng đồng mê xê dịch, biên tập kỹ lưỡng trước khi lên trang.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            href="/write"
            className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-800"
          >
            <PenLine className="h-4 w-4 text-orange-400" />
            Chia sẻ bài review của bạn
          </Link>
        </div>
      </section>

      <Suspense fallback={<FeedSkeleton />}>
        <FeedSection searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function FeedSection({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const category = sp.c === "food" || sp.c === "travel" ? sp.c : undefined;
  const province = sp.p?.trim() || undefined;
  const query = sp.q?.trim() || undefined;

  const { configured } = getSupabaseEnv();
  let posts: CardPost[] = [];
  let usingSample = false;

  if (configured) {
    const supabase = await createClient();
    let req = supabase
      .from("posts")
      .select(
        "id, slug, title, excerpt, cover_url, category, province, place_name, published_at, author:profiles!posts_author_id_fkey(full_name, avatar_url)",
      )
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(30);

    if (category) req = req.eq("category", category);
    if (province) req = req.eq("province", province);
    if (query) {
      const q = query.replace(/[%_]/g, "");
      req = req.or(`title.ilike.%${q}%,place_name.ilike.%${q}%,excerpt.ilike.%${q}%`);
    }

    const { data } = await req.returns<Post[]>();
    if (data && data.length > 0) {
      posts = data;
    } else if (!category && !province && !query) {
      // Khi DB mới tinh chưa có bài nào được xuất bản, hiển thị bài mẫu để trang chủ sinh động
      posts = SAMPLE_POSTS;
      usingSample = true;
    }
  } else {
    usingSample = true;
    posts = SAMPLE_POSTS.filter((post) => {
      if (category && post.category !== category) return false;
      if (province && post.province !== province) return false;
      if (query) {
        const q = query.toLowerCase();
        const hay = `${post.title} ${post.place_name ?? ""} ${post.excerpt ?? ""} ${post.province ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  const [featured, second, third, ...rest] = posts;

  return (
    <section className="mt-8">
      <FilterBar category={category} province={province} query={query} />

      {usingSample && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
          <span className="flex items-center gap-2 font-medium">
            <Sparkles className="h-4 w-4 text-amber-600" />
            Đang hiển thị các bài viết mẫu minh hoạ bố cục ảnh Instagram (Carousel, Mosaic, Duo, Grid).
          </span>
          <Link href="/write" className="font-semibold underline underline-offset-2 hover:text-orange-700">
            Thử màn hình viết bài ngay →
          </Link>
        </div>
      )}

      {posts.length === 0 ? (
        <div className="mt-14 rounded-3xl border border-dashed border-stone-200 px-6 py-20 text-center">
          <p className="font-display text-2xl font-bold text-stone-800">Chưa có bài viết phù hợp</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-500">
            Hãy là người đầu tiên chia sẻ review và bộ ảnh đẹp về địa điểm này cho cộng đồng Vivu.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-full border border-stone-300 px-5 py-2.5 text-sm font-medium text-stone-700 hover:border-stone-400"
            >
              Xem tất cả
            </Link>
            <Link
              href="/write"
              className="rounded-full bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
            >
              Viết bài đầu tiên
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Bento Hero Grid */}
          {featured && (
            <div className="mt-8 grid gap-5 lg:grid-cols-12 lg:grid-rows-2">
              <div className={second ? "lg:col-span-7 lg:row-span-2 lg:min-h-[560px]" : "lg:col-span-12 lg:min-h-[480px]"}>
                <PostCard post={featured} size="lg" />
              </div>
              {second && (
                <div className="lg:col-span-5">
                  <PostCard post={second} />
                </div>
              )}
              {third && (
                <div className="lg:col-span-5">
                  <PostCard post={third} />
                </div>
              )}
            </div>
          )}

          {/* Editorial 3-column Instagram aspect grid */}
          {rest.length > 0 && (
            <div className="mt-12">
              <h2 className="mb-6 font-display text-2xl font-bold text-stone-900">Mới lên trang</h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function FeedSkeleton() {
  return (
    <div className="mt-8 animate-pulse">
      <div className="h-14 rounded-2xl bg-stone-100" />
      <div className="mt-8 grid gap-5 lg:grid-cols-12">
        <div className="aspect-[4/5] rounded-2xl bg-stone-100 lg:col-span-7 lg:aspect-auto lg:h-[560px]" />
        <div className="grid gap-5 lg:col-span-5">
          <div className="aspect-[4/5] rounded-2xl bg-stone-100" />
          <div className="aspect-[4/5] rounded-2xl bg-stone-100" />
        </div>
      </div>
    </div>
  );
}
