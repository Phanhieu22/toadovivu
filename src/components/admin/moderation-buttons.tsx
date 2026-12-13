"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2, Mail, Send, XCircle } from "lucide-react";
import { approvePost, rejectPost } from "@/app/(site)/admin/actions";
import type { PostStatus } from "@/lib/types";

export function ModerationButtons({
  postId,
  status,
  authorName,
}: {
  postId: string;
  status: PostStatus;
  authorName?: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [approveOpen, setApproveOpen] = useState(false);
  const [thankYouNote, setThankYouNote] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  function onApprove(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await approvePost(postId, thankYouNote);
      if (!res.ok) {
        setError(res.error);
      } else {
        setApproveOpen(false);
        setThankYouNote("");
        router.refresh();
      }
    });
  }

  function onReject(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await rejectPost(postId, reason);
      if (!res.ok) {
        setError(res.error);
      } else {
        setRejectOpen(false);
        setReason("");
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {status !== "published" && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setError(null);
              setRejectOpen(false);
              setApproveOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {isPending && approveOpen ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Duyệt & Đăng bài
          </button>
        )}

        {status !== "rejected" && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setError(null);
              setApproveOpen(false);
              setRejectOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            Từ chối
          </button>
        )}
      </div>

      {approveOpen && (
        <form
          onSubmit={onApprove}
          className="mt-1 flex w-full min-w-[300px] max-w-md flex-col gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-left"
        >
          <label className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
            <Mail className="h-3.5 w-3.5 text-emerald-700" />
            Email cảm ơn {authorName ? `tới ${authorName}` : "tác giả"}
          </label>
          <p className="text-[11px] leading-relaxed text-emerald-800">
            Hệ thống sẽ tự động gửi email cảm ơn kèm link bài viết. Bạn có thể nhắn thêm đôi lời riêng bên dưới (không bắt buộc):
          </p>
          <textarea
            rows={2}
            value={thankYouNote}
            onChange={(e) => setThankYouNote(e.target.value)}
            placeholder="Ví dụ: Cảm ơn bạn đã chia sẻ bài review rất chi tiết và bộ ảnh tuyệt đẹp! Mong chờ bài viết tiếp theo của bạn…"
            className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-stone-800 outline-none focus:border-emerald-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setApproveOpen(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-white"
            >
              Huỷ
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Xác nhận duyệt & Gửi email
            </button>
          </div>
        </form>
      )}

      {rejectOpen && (
        <form
          onSubmit={onReject}
          className="mt-1 flex w-full min-w-[280px] max-w-md flex-col gap-2 rounded-xl border border-red-200 bg-red-50/70 p-3 text-left"
        >
          <label className="text-xs font-medium text-red-900">
            Lý do từ chối (tác giả sẽ thấy để chỉnh sửa)
          </label>
          <textarea
            required
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ví dụ: Ảnh hơi mờ, bạn bổ sung thêm địa chỉ cụ thể của quán nhé…"
            className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-stone-800 outline-none focus:border-red-400"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectOpen(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-white"
            >
              Huỷ
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              Xác nhận từ chối
            </button>
          </div>
        </form>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
