"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  Check,
  Loader2,
  Lock,
  Mail,
  Send,
  ShieldCheck,
  ShieldOff,
  UserCheck,
} from "lucide-react";
import { changeUserRole } from "@/app/(site)/admin/actions";
import type { Role } from "@/lib/types";

export function UserRoleButton({
  userId,
  currentRole,
  isEnvAdmin,
  isSelf,
  userName,
  userEmail,
}: {
  userId: string;
  currentRole: Role;
  isEnvAdmin: boolean;
  isSelf: boolean;
  userName?: string | null;
  userEmail?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [adminNote, setAdminNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: "success" | "info" | "warn";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (isEnvAdmin) {
    return (
      <span
        title="Email này được khai báo trong biến ADMIN_EMAILS của file .env nên luôn giữ quyền Admin."
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
      >
        <Lock className="h-3.5 w-3.5" />
        Cố định theo .env
      </span>
    );
  }

  if (isSelf) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-500">
        <UserCheck className="h-3.5 w-3.5" />
        Tài khoản của bạn
      </span>
    );
  }

  const nextRole: Role = currentRole === "admin" ? "client" : "admin";

  function handleConfirm(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await changeUserRole(
        userId,
        nextRole,
        nextRole === "admin" ? adminNote : undefined,
      );
      if (!res.ok) {
        setError(res.error);
      } else {
        setConfirming(false);
        setAdminNote("");
        if (res.mail) {
          if (res.mail.sent) {
            setNotice({
              tone: "success",
              text: `Đã cấp quyền Admin & gửi email thông báo${userEmail ? ` tới ${userEmail}` : ""}.`,
            });
          } else if (res.mail.reason === "smtp_not_configured") {
            setNotice({
              tone: "info",
              text: "Đã cấp quyền Admin (nội dung email đã in ở terminal do chưa cấu hình SMTP).",
            });
          } else if (res.mail.reason === "local_address") {
            setNotice({
              tone: "info",
              text: "Đã cấp quyền Admin (bỏ qua gửi SMTP với địa chỉ email nội bộ @vivu.local).",
            });
          } else if (res.mail.reason === "send_error") {
            setNotice({
              tone: "warn",
              text: "Đã cấp quyền Admin nhưng gửi email thất bại — vui lòng kiểm tra lại cấu hình SMTP.",
            });
          }
        }
        router.refresh();
      }
    });
  }

  const recipientDisplay = userName?.trim() || userEmail || "thành viên này";

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      {!confirming ? (
        currentRole === "client" ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setError(null);
              setNotice(null);
              setConfirming(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-stone-800 disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-orange-400" />
            Cấp quyền Admin
          </button>
        ) : (
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setError(null);
              setNotice(null);
              setConfirming(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            <ShieldOff className="h-3.5 w-3.5" />
            Gỡ quyền Admin
          </button>
        )
      ) : nextRole === "admin" ? (
        <form
          onSubmit={handleConfirm}
          className="flex w-full min-w-[290px] max-w-sm flex-col gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-3.5 text-left shadow-2xs"
        >
          <label className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
            <Mail className="h-3.5 w-3.5 text-emerald-700" />
            Gửi email cấp Admin tới {recipientDisplay}
          </label>
          <p className="text-[11px] leading-relaxed text-emerald-800">
            Hệ thống sẽ tự động gửi email thông báo kèm đường dẫn Bàn biên tập. Bạn có thể ghi thêm lời nhắn chào mừng (không bắt buộc):
          </p>
          <textarea
            rows={2}
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            placeholder="Ví dụ: Chào mừng bạn đồng hành cùng đội ngũ quản trị và biên tập bài viết của Vivu nhé!"
            className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs text-stone-800 outline-none focus:border-emerald-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setConfirming(false);
                setAdminNote("");
              }}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-white"
            >
              Huỷ
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Xác nhận cấp & Gửi email
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 p-1">
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleConfirm()}
            className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
            Xác nhận gỡ
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => setConfirming(false)}
            className="rounded-full px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-white hover:text-stone-900"
          >
            Huỷ
          </button>
        </div>
      )}

      {notice && (
        <p
          className={
            notice.tone === "success"
              ? "max-w-xs text-xs font-medium text-emerald-700 sm:text-right"
              : notice.tone === "warn"
                ? "max-w-xs text-xs font-medium text-amber-700 sm:text-right"
                : "max-w-xs text-xs text-stone-600 sm:text-right"
          }
        >
          {notice.text}
        </p>
      )}

      {error && <p className="max-w-xs text-xs text-red-600 sm:text-right">{error}</p>}
    </div>
  );
}
