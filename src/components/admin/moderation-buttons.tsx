"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2, XCircle } from "lucide-react";
import { approvePost, rejectPost } from "@/app/(site)/admin/actions";
import type { PostStatus } from "@/lib/types";

export function ModerationButtons({
  postId,
  status,
}: {
  postId: string;
  status: PostStatus;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  function onApprove() {
    setError(null);
    startTransition(async () => {
      const res = await approvePost(postId);
      if (!res.ok) setError(res.error);
      else router.refresh();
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
            onClick={onApprove}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Duyệt & Đăng bài
          </button>
        )}

        {status !== "rejected" && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => setRejectOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            Từ chối
          </button>
        )}
      </div>

      {rejectOpen && (
        <form
          onSubmit={onReject}
          className="mt-1 flex w-full min-w-[280px] max-w-md flex-col gap-2 rounded-xl border border-red-200 bg-red-50/70 p-3"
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
