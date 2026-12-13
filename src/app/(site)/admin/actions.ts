"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { setPostModeration, updateUserRole } from "@/lib/db";
import type { Role } from "@/lib/types";

type Result = { ok: true } | { ok: false; error: string };

async function requireAdmin() {
  const { profile } = await getCurrentUser();
  if (!profile || profile.role !== "admin") return null;
  return profile;
}

export async function approvePost(id: string): Promise<Result> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Chỉ admin mới có quyền duyệt bài." };

  try {
    const { slug } = await setPostModeration(id, { status: "published" });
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

export async function changeUserRole(userId: string, nextRole: Role): Promise<Result> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Chỉ admin mới có quyền phân quyền tài khoản." };
  if (nextRole !== "admin" && nextRole !== "client") {
    return { ok: false, error: "Quyền không hợp lệ." };
  }

  try {
    await updateUserRole(userId, nextRole, admin);
    revalidatePath("/admin/users");
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "Lỗi khi cập nhật quyền tài khoản." };
  }
}
