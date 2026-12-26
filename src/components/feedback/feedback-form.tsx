"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  FileText,
  HelpCircle,
  MessageSquareHeart,
  Send,
  Sparkles,
  Star,
} from "lucide-react";
import { submitFeedback, type FeedbackFormState } from "@/app/(site)/feedback/actions";
import { TurnstileWidget } from "@/components/security/turnstile-widget";
import { FEEDBACK_TOPIC_LABEL, type FeedbackTopic } from "@/lib/types";
import { cn } from "@/lib/utils";

const TOPICS: {
  value: FeedbackTopic;
  label: string;
  icon: typeof Sparkles;
}[] = [
  { value: "general", label: FEEDBACK_TOPIC_LABEL.general, icon: MessageSquareHeart },
  { value: "feature", label: FEEDBACK_TOPIC_LABEL.feature, icon: Sparkles },
  { value: "content", label: FEEDBACK_TOPIC_LABEL.content, icon: FileText },
  { value: "bug", label: FEEDBACK_TOPIC_LABEL.bug, icon: Bug },
  { value: "other", label: FEEDBACK_TOPIC_LABEL.other, icon: HelpCircle },
];

const RATING_TEXT: Record<number, string> = {
  1: "Cần cải thiện nhiều",
  2: "Chưa thực sự tốt",
  3: "Ổn, dùng được",
  4: "Hài lòng",
  5: "Rất tuyệt vời!",
};

const initialState: FeedbackFormState = { status: "idle" };

export type FeedbackFormStateWithAttempt = FeedbackFormState;

export function FeedbackForm({
  defaultName = "",
  defaultEmail = "",
  isLoggedIn = false,
  turnstileSiteKey = null,
}: {
  defaultName?: string;
  defaultEmail?: string;
  isLoggedIn?: boolean;
  turnstileSiteKey?: string | null;
}) {
  const [attemptCount, setAttemptCount] = useState(0);
  const [state, rawFormAction, pending] = useActionState(
    async (prev: FeedbackFormState, fd: FormData) => {
      const next = await submitFeedback(prev, fd);
      if (next.status === "error") {
        setAttemptCount((c) => c + 1);
      }
      return next;
    },
    initialState,
  );
  const [topic, setTopic] = useState<FeedbackTopic>("general");
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [message, setMessage] = useState("");
  const [dismissedSuccessAt, setDismissedSuccessAt] = useState<string | null>(null);

  const showSuccess =
    state.status === "success" && state.submittedAt !== dismissedSuccessAt;

  if (showSuccess) {
    return (
      <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-2xs sm:p-12">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="mt-5 font-display text-3xl font-bold text-stone-900">
          Cảm ơn bạn đã đóng góp ý kiến!
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-stone-600">
          Ý kiến của bạn đã được chuyển trực tiếp tới đội ngũ Quản trị viên Vivu. Mọi phản hồi đều được Admin đọc kỹ để cải thiện trải nghiệm cộng đồng.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setDismissedSuccessAt(state.submittedAt);
              setMessage("");
              setRating(0);
              setTopic("general");
            }}
            className="rounded-full border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-stone-700 transition hover:border-stone-400 hover:text-stone-900"
          >
            Gửi thêm ý kiến khác
          </button>
          <Link
            href="/"
            className="rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800"
          >
            Tiếp tục khám phá Vivu
          </Link>
        </div>
      </div>
    );
  }

  const activeStar = hoverRating || rating;

  return (
    <form
      action={rawFormAction}
      className="rounded-3xl border border-stone-200 bg-white p-6 shadow-2xs sm:p-8"
    >
      {/* Chủ đề góp ý */}
      <div>
        <label className="block text-sm font-semibold text-stone-900">
          Chủ đề bạn muốn góp ý
        </label>
        <input type="hidden" name="topic" value={topic} />
        <div className="mt-3 flex flex-wrap gap-2">
          {TOPICS.map((item) => {
            const Icon = item.icon;
            const active = topic === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setTopic(item.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition",
                  active
                    ? "bg-stone-900 text-white shadow-2xs"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900",
                )}
              >
                <Icon className={cn("h-4 w-4", active ? "text-orange-400" : "text-stone-400")} />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Đánh giá trải nghiệm (tuỳ chọn) */}
      <div className="mt-6">
        <label className="block text-sm font-semibold text-stone-900">
          Mức độ hài lòng với Vivu{" "}
          <span className="font-normal text-stone-400">(không bắt buộc)</span>
        </label>
        <input type="hidden" name="rating" value={rating > 0 ? String(rating) : ""} />
        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center gap-1"
            onMouseLeave={() => setHoverRating(0)}
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= activeStar;
              return (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onClick={() => setRating((prev) => (prev === star ? 0 : star))}
                  aria-label={`${star} sao`}
                  className="rounded-lg p-1 transition hover:scale-110 focus:outline-none"
                >
                  <Star
                    className={cn(
                      "h-6 w-6 transition",
                      filled
                        ? "fill-amber-400 text-amber-400"
                        : "fill-transparent text-stone-300 hover:text-amber-300",
                    )}
                  />
                </button>
              );
            })}
          </div>
          {activeStar > 0 && (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              {RATING_TEXT[activeStar]}
            </span>
          )}
        </div>
      </div>

      {/* Nội dung góp ý */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="feedback-message" className="block text-sm font-semibold text-stone-900">
            Nội dung ý kiến đóng góp <span className="text-orange-600">*</span>
          </label>
          <span className="text-xs text-stone-400">{message.length}/3000</span>
        </div>
        <textarea
          id="feedback-message"
          name="message"
          rows={6}
          required
          maxLength={3000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Chia sẻ điều bạn thích, điểm cần cải thiện, lỗi gặp phải hoặc tính năng bạn mong muốn xuất hiện trên Vivu…"
          className="mt-2 w-full rounded-2xl border border-stone-200 bg-stone-50/50 px-4 py-3 text-sm leading-relaxed text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-stone-400 focus:bg-white"
        />
      </div>

      {/* Thông tin người gửi (tuỳ chọn) */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="feedback-name" className="block text-sm font-semibold text-stone-900">
            Tên của bạn{" "}
            <span className="font-normal text-stone-400">(không bắt buộc)</span>
          </label>
          <input
            id="feedback-name"
            name="senderName"
            type="text"
            maxLength={120}
            defaultValue={defaultName}
            placeholder="Ví dụ: Minh Anh (hoặc để trống nếu ẩn danh)"
            className="mt-2 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-stone-400 focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="feedback-email" className="block text-sm font-semibold text-stone-900">
            Email liên hệ{" "}
            <span className="font-normal text-stone-400">(không bắt buộc)</span>
          </label>
          <input
            id="feedback-email"
            name="senderEmail"
            type="email"
            maxLength={180}
            defaultValue={defaultEmail}
            placeholder="ban@example.com (nếu muốn nhận phản hồi)"
            className="mt-2 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-stone-400 focus:bg-white"
          />
        </div>
      </div>

      {isLoggedIn && (
        <p className="mt-3 text-xs text-stone-500">
          Bạn đang đăng nhập — thông tin tài khoản đã được điền sẵn (bạn có thể chỉnh sửa hoặc xoá nếu muốn).
        </p>
      )}

      {turnstileSiteKey && (
        <div className="mt-6">
          <TurnstileWidget
            siteKey={turnstileSiteKey}
            action="feedback"
            resetSignal={attemptCount}
          />
        </div>
      )}

      {state.status === "error" && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <div className="mt-7 flex flex-col justify-between gap-4 border-t border-stone-100 pt-5 sm:flex-row sm:items-center">
        <p className="text-xs text-stone-500">
          Chỉ Quản trị viên (Admin) mới có quyền xem nội dung góp ý này.
        </p>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {pending ? "Đang gửi ý kiến…" : "Gửi đóng góp ý kiến"}
        </button>
      </div>
    </form>
  );
}
