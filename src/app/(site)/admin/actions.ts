"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  getPostById,
  getUserById,
  markAllFeedbacksRead,
  removeFeedback,
  setFeedbackStatus,
  setPostModeration,
  updateUserRole,
} from "@/lib/db";
import {
  sendAdminRoleGrantedEmail,
  sendPostApprovedThankYouEmail,
  type SendMailResult,
} from "@/lib/mailer";
import type { FeedbackStatus, Role } from "@/lib/types";

type Result = { ok: true } | { ok: false; error: string };
export type ChangeRoleResult =
  | { ok: true; mail?: SendMailResult }
  | { ok: false; error: string };

async function requireAdmin() {
  const { profile } = await getCurrentUser();
  if (!profile || profile.role !== "admin") return null;
  return profile;
}

export async function approvePost(id: string, thankYouNote?: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Chỉ admin mới có quyền duyệt bài." };

  try {
    const existingPost = await getPostById(id);
    if (!existingPost) return { ok: false, error: "Không tìm thấy bài viết." };

    const wasAlreadyPublished = existingPost.status === "published";
    const { slug } = await setPostModeration(id, { status: "published" });

    if (!wasAlreadyPublished) {
      const author = await getUserById(existingPost.author_id);
      await sendPostApprovedThankYouEmail({
        authorEmail: author?.email,
        authorName: author?.full_name,
        postTitle: existingPost.title,
        postSlug: slug,
        category: existingPost.category,
        placeName: existingPost.place_name,
        province: existingPost.province,
        adminNote: thankYouNote,
        adminName: admin.full_name,
      });
    }

    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/me");
    revalidatePath(`/posts/${slug}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Lỗi khi duyệt bài." };
  }
}

export async function rejectPost(id: string, reason: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Chỉ admin mới có quyền duyệt bài." };

  try {
    const { slug } = await setPostModeration(id, {
      status: "rejected",
      reason: reason.trim() || "Bài viết chưa đạt yêu cầu.",
    });
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/me");
    revalidatePath(`/posts/${slug}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Lỗi khi từ chối bài." };
  }
}

export async function changeUserRole(
  userId: string,
  nextRole: Role,
  adminNote?: string,
): Promise<ChangeRoleResult> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Chỉ admin mới có quyền phân quyền tài khoản." };
  if (nextRole !== "admin" && nextRole !== "client") {
    return { ok: false, error: "Quyền không hợp lệ." };
  }

  try {
    const updated = await updateUserRole(userId, nextRole, admin);
    let mail: SendMailResult | undefined;

    if (updated.previousRole !== "admin" && updated.role === "admin") {
      mail = await sendAdminRoleGrantedEmail({
        recipientEmail: updated.email,
        recipientName: updated.full_name,
        grantedByName: admin.full_name,
        grantedByEmail: admin.email,
        adminNote,
      });
    }

    revalidatePath("/admin/users");
    revalidatePath("/admin");
    return { ok: true, mail };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Lỗi khi cập nhật quyền tài khoản." };
  }
}

export async function toggleFeedbackRead(
  id: string,
  nextStatus: FeedbackStatus,
): Promise<Result> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Chỉ admin mới có quyền đọc và quản lý góp ý." };
  if (nextStatus !== "read" && nextStatus !== "unread") {
    return { ok: false, error: "Trạng thái không hợp lệ." };
  }

  try {
    await setFeedbackStatus(id, nextStatus);
    revalidatePath("/admin/feedback");
    revalidatePath("/admin");
    revalidatePath("/admin/users");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Lỗi khi cập nhật trạng thái góp ý." };
  }
}

export async function markAllFeedbackAsRead(): Promise<Result> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Chỉ admin mới có quyền quản lý góp ý." };

  try {
    await markAllFeedbacksRead();
    revalidatePath("/admin/feedback");
    revalidatePath("/admin");
    revalidatePath("/admin/users");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Lỗi khi đánh dấu đã đọc." };
  }
}

export async function deleteFeedbackItem(id: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Chỉ admin mới có quyền xoá góp ý." };

  try {
    await removeFeedback(id);
    revalidatePath("/admin/feedback");
    revalidatePath("/admin");
    revalidatePath("/admin/users");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Lỗi khi xoá góp ý." };
  }
}
