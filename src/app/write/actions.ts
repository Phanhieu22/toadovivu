"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import type { Category, DocNode, PostStatus } from "@/lib/types";
import { docImages, docToText, randomId, slugify } from "@/lib/utils";

export interface SavePostInput {
  id?: string | null;
  title: string;
  category: Category;
  province: string | null;
  place_name: string | null;
  address: string | null;
  cover_url: string | null;
  content: DocNode;
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export async function savePost(
  input: SavePostInput,
): Promise<Result<{ id: string; slug: string; status: PostStatus; updated_at: string }>> {
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const payload = {
    title: input.title.trim().slice(0, 200),
    category: input.category === "travel" ? "travel" : "food",
    province: input.province || null,
    place_name: input.place_name?.trim() || null,
    address: input.address?.trim() || null,
    cover_url: input.cover_url || docImages(input.content)[0] || null,
    content: input.content,
    excerpt: docToText(input.content, 200) || null,
  };

  if (input.id) {
    const { data, error } = await supabase
      .from("posts")
      .update(payload)
      .eq("id", input.id)
      .select("id, slug, status, updated_at")
      .single();
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/posts/${data.slug}`);
    return { ok: true, data };
  }

  const slug = `${slugify(payload.title) || "bai-viet"}-${randomId(5)}`;
  const { data, error } = await supabase
    .from("posts")
    .insert({ ...payload, slug, author_id: user.id, status: "draft" })
    .select("id, slug, status, updated_at")
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, data };
}

export async function submitPost(id: string): Promise<Result<{ status: PostStatus }>> {
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };

  const { data: post } = await supabase
    .from("posts")
    .select("title, place_name, province, content, cover_url")
    .eq("id", id)
    .single();
  if (!post) return { ok: false, error: "Không tìm thấy bài viết." };
  if ((post.title ?? "").trim().length < 5) return { ok: false, error: "Tiêu đề cần ít nhất 5 ký tự." };
  if (!post.place_name || !post.province) return { ok: false, error: "Hãy nhập tên địa điểm và tỉnh/thành." };
  if (docToText(post.content as DocNode, 400).length < 50)
    return { ok: false, error: "Nội dung review hơi ngắn – hãy viết ít nhất vài câu nhé." };

  const { data, error } = await supabase
    .from("posts")
    .update({ status: "pending" })
    .eq("id", id)
    .select("status")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  revalidatePath("/me");
  return { ok: true, data };
}

export async function deletePost(id: string): Promise<Result<null>> {
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false, error: "Bạn cần đăng nhập." };
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/me");
  revalidatePath("/");
  return { ok: true, data: null };
}
