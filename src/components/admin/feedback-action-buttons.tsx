"use client";

import { useTransition } from "react";
import { Check, CheckCheck, Mail, MailOpen, Trash2 } from "lucide-react";
import {
  deleteFeedbackItem,
  markAllFeedbackAsRead,
  toggleFeedbackRead,
} from "@/app/(site)/admin/actions";
import type { FeedbackStatus } from "@/lib/types";

export function FeedbackActionButtons({
  feedbackId,
  status,
  replyEmail,
  senderName,
}: {
  feedbackId: string;
  status: FeedbackStatus;
  replyEmail?: string | null;
  senderName?: string | null;
}) {
  const [pending, startTransition] = useTransition();

  const handleToggle = () => {
    const next: FeedbackStatus = status === "unread" ? "read" : "unread";
    startTransition(async () => {
      const res = await toggleFeedbackRead(feedbackId, next);
      if (!res.ok) alert(res.error);
    });
  };

  const handleDelete = () => {
    if (!window.confirm("Bạn có chắc muốn xoá ý kiến đóng góp này không?")) return;
    startTransition(async () => {
      const res = await deleteFeedbackItem(feedbackId);
      if (!res.ok) alert(res.error);
    });
  };

  const mailtoHref = replyEmail
    ? `mailto:${encodeURIComponent(replyEmail)}?subject=${encodeURIComponent(
        `Phản hồi ý kiến đóng góp trên Vivu${senderName ? ` – ${senderName}` : ""}`,
      )}`
    : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "unread" ? (
        <button
          type="button"
          disabled={pending}
          onClick={handleToggle}
          className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          Đánh dấu đã đọc
        </button>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={handleToggle}
          className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-600 transition hover:border-stone-300 hover:text-stone-900 disabled:opacity-50"
        >
          <MailOpen className="h-3.5 w-3.5" />
          Đánh dấu chưa đọc
        </button>
      )}

      {mailtoHref && (
        <a
          href={mailtoHref}
          className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:border-stone-300 hover:text-stone-900"
        >
          <Mail className="h-3.5 w-3.5 text-orange-600" />
          Phản hồi Email
        </a>
      )}

      <button
        type="button"
        disabled={pending}
        onClick={handleDelete}
        title="Xoá ý kiến này"
        className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function MarkAllFeedbackReadButton({ unreadCount }: { unreadCount: number }) {
  const [pending, startTransition] = useTransition();

  if (unreadCount <= 0) return null;

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          const res = await markAllFeedbackAsRead();
          if (!res.ok) alert(res.error);
        });
      }}
      className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 transition hover:border-stone-400 hover:text-stone-900 disabled:opacity-50"
    >
      <CheckCheck className="h-4 w-4 text-emerald-600" />
      {pending ? "Đang cập nhật…" : `Đánh dấu tất cả đã đọc (${unreadCount})`}
    </button>
  );
}
