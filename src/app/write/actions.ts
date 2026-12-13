"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { deleteObject } from "@/lib/storage";
import {
  createDraftPost,
  getPostById,
  getUserById,
  markPostPending,
  removePost,
  updateExistingPost,
} from "@/lib/db";
import { sendPostPendingReviewEmail } from "@/lib/mailer";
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
  const { profile } = await getCurrentUser();
  if (!profile) return { ok: false, error: "Bạn cần đăng nhập." };

  const title = input.title.trim().slice(0, 200);
  const category: Category = input.category === "travel" ? "travel" : "food";
  const province = input.province || null;
  const place_name = input.place_name?.trim() || null;
  const address = input.address?.trim() || null;
  const cover_url = input.cover_url || docImages(input.content)[0] || null;
  const excerpt = docToText(input.content, 200) || null;

  try {
    if (input.id) {
      const updated = await updateExistingPost({
        id: input.id,
        actor: profile,
        title,
        category,
        province,
        place_name,
        address,
        cover_url,
        content: input.content,
        excerpt,
      });
      if (!updated) return { ok: false, error: "Không tìm thấy bài viết." };

      if (updated.previousStatus !== "pending" && updated.status === "pending") {
        const author = await getUserById(updated.author_id);
        await sendPostPendingReviewEmail({
          authorEmail: author?.email,
          authorName: author?.full_name,
          postTitle: title,
          postSlug: updated.slug,
          category,
          placeName: place_name,
          province,
        });
      }

      revalidatePath(`/posts/${updated.slug}`);
      revalidatePath("/me");
      return {
        ok: true,
        data: {
          id: updated.id,
          slug: updated.slug,
          status: updated.status,
          updated_at: updated.updated_at,
        },
      };
    }

    const slug = `${slugify(title) || "bai-viet"}-${randomId(5)}`;
    const created = await createDraftPost({
      authorId: profile.id,
      title,
      slug,
      category,
      province,
      place_name,
      address,
      cover_url,
      content: input.content,
      excerpt,
    });
    revalidatePath("/me");
    return { ok: true, data: created };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Không thể lưu bài viết." };
  }
}

export async function submitPost(id: string): Promise<Result<{ status: PostStatus }>> {
  const { profile } = await getCurrentUser();
  if (!profile) return { ok: false, error: "Bạn cần đăng nhập." };

  const post = await getPostById(id);
  if (!post) return { ok: false, error: "Không tìm thấy bài viết." };
  if (post.author_id !== profile.id && profile.role !== "admin") {
    return { ok: false, error: "Bạn không có quyền thao tác bài viết này." };
  }
  if ((post.title ?? "").trim().length < 5) {
    return { ok: false, error: "Tiêu đề cần ít nhất 5 ký tự." };
  }
  if (!post.place_name || !post.province) {
    return { ok: false, error: "Hãy nhập tên địa điểm và tỉnh/thành." };
  }
  if (docToText(post.content, 400).length < 50) {
    return { ok: false, error: "Nội dung review hơi ngắn – hãy viết ít nhất vài câu nhé." };
  }

  try {
    const wasAlreadyPending = post.status === "pending";
    const status = await markPostPending(id, profile);

    if (!wasAlreadyPending) {
      const author = await getUserById(post.author_id);
      await sendPostPendingReviewEmail({
        authorEmail: author?.email,
        authorName: author?.full_name,
        postTitle: post.title,
        postSlug: post.slug,
        category: post.category,
        placeName: post.place_name,
        province: post.province,
      });
    }

    revalidatePath("/admin");
    revalidatePath("/me");
    revalidatePath(`/posts/${post.slug}`);
    return { ok: true, data: { status } };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Không thể gửi duyệt." };
  }
}

export async function deletePost(id: string): Promise<Result<null>> {
  const { profile } = await getCurrentUser();
  if (!profile) return { ok: false, error: "Bạn cần đăng nhập." };

  try {
    const post = await getPostById(id);
    await removePost(id, profile);

    if (post) {
      const urls = new Set<string>(docImages(post.content));
      if (post.cover_url) urls.add(post.cover_url);
      const prefix = "/api/uploads/";
      await Promise.allSettled(
        Array.from(urls)
          .filter((u) => u.startsWith(prefix))
          .map((u) => deleteObject(u.slice(prefix.length))),
      );
    }

    revalidatePath("/me");
    revalidatePath("/admin");
    revalidatePath("/");
    return { ok: true, data: null };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Không thể xoá bài viết." };
  }
}
