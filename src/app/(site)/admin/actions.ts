"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";

type Result = { ok: true } | { ok: false; error: string };

async function requireAdmin() {
  const ctx = await getCurrentUser();
  if (!ctx.user || ctx.profile?.role !== "admin") return null;
  return ctx;
}

export async function approvePost(id: string): Promise<Result> {
  const ctx = await requireAdmin();
  if (!ctx) return { ok: false, error: "Chỉ admin mới có quyền duyệt bài." };
  const { data, error } = await ctx.supabase
    .from("posts")
    .update({ status: "published" })
    .eq("id", id)
    .select("slug")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath(`/posts/${data.slug}`);
  return { ok: true };
}

export async function rejectPost(id: string, reason: string): Promise<Result> {
  const ctx = await requireAdmin();
  if (!ctx) return { ok: false, error: "Chỉ admin mới có quyền duyệt bài." };
  const { data, error } = await ctx.supabase
    .from("posts")
    .update({ status: "rejected", reject_reason: reason.trim() || "Bài viết chưa đạt yêu cầu." })
    .eq("id", id)
    .select("slug")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath(`/posts/${data.slug}`);
  return { ok: true };
}
