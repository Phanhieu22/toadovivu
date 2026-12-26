"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getVerifyBotChallengeUseCase } from "@/container/server";
import { getCurrentUser } from "@/lib/auth";
import { createFeedback } from "@/lib/db";
import type { FeedbackTopic } from "@/lib/types";

export type FeedbackFormState =
  | { status: "idle" }
  | { status: "success"; submittedAt: string }
  | { status: "error"; error: string };

const VALID_TOPICS: FeedbackTopic[] = ["general", "feature", "content", "bug", "other"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function submitFeedback(
  _prevState: FeedbackFormState,
  formData: FormData,
): Promise<FeedbackFormState> {
  try {
    const reqHeaders = await headers();
    const turnstileToken = String(formData.get("cf-turnstile-response") ?? "");
    const botCheck = await getVerifyBotChallengeUseCase().verifySubmission({
      token: turnstileToken,
      headers: reqHeaders,
      expectedAction: "feedback",
    });
    if (!botCheck.success) {
      return {
        status: "error",
        error: botCheck.errorMessage || "Xác thực bảo mật thất bại. Vui lòng thử lại.",
      };
    }

    const { profile } = await getCurrentUser();

    const rawTopic = String(formData.get("topic") ?? "general").trim() as FeedbackTopic;
    const topic: FeedbackTopic = VALID_TOPICS.includes(rawTopic) ? rawTopic : "general";

    const rawRating = String(formData.get("rating") ?? "").trim();
    let rating: number | null = null;
    if (rawRating) {
      const parsed = Number(rawRating);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 5) {
        rating = parsed;
      }
    }

    const rawName = String(formData.get("senderName") ?? "").trim();
    const rawEmail = String(formData.get("senderEmail") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();

    if (!message) {
      return { status: "error", error: "Vui lòng nhập nội dung ý kiến đóng góp của bạn." };
    }
    if (message.length < 5) {
      return { status: "error", error: "Nội dung góp ý quá ngắn (tối thiểu 5 ký tự)." };
    }
    if (message.length > 3000) {
      return { status: "error", error: "Nội dung góp ý tối đa 3.000 ký tự." };
    }
    if (rawName.length > 120) {
      return { status: "error", error: "Tên hiển thị tối đa 120 ký tự." };
    }
    if (rawEmail) {
      if (rawEmail.length > 180 || !EMAIL_REGEX.test(rawEmail)) {
        return { status: "error", error: "Địa chỉ email không hợp lệ." };
      }
    }

    const senderName = rawName || profile?.full_name || null;
    const senderEmail = rawEmail || profile?.email || null;

    const created = await createFeedback({
      userId: profile?.id ?? null,
      senderName,
      senderEmail,
      topic,
      rating,
      message,
    });

    revalidatePath("/admin/feedback");
    revalidatePath("/admin");
    revalidatePath("/admin/users");

    return { status: "success", submittedAt: created.created_at };
  } catch (e) {
    return {
      status: "error",
      error: (e as Error)?.message || "Không thể gửi ý kiến lúc này. Vui lòng thử lại sau.",
    };
  }
}
