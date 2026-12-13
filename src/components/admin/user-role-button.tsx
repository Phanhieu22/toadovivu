"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2, Lock, ShieldCheck, ShieldOff, UserCheck } from "lucide-react";
import { changeUserRole } from "@/app/(site)/admin/actions";
import type { Role } from "@/lib/types";

export function UserRoleButton({
  userId,
  currentRole,
  isEnvAdmin,
  isSelf,
}: {
  userId: string;
  currentRole: Role;
  isEnvAdmin: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const res = await changeUserRole(userId, nextRole);
      if (!res.ok) {
        setError(res.error);
      } else {
        setConfirming(false);
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      {!confirming ? (
        currentRole === "client" ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setError(null);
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
              setConfirming(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            <ShieldOff className="h-3.5 w-3.5" />
            Gỡ quyền Admin
          </button>
        )
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 p-1">
          <button
            type="button"
            disabled={isPending}
            onClick={handleConfirm}
            className={
              nextRole === "admin"
                ? "inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                : "inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            }
          >
            {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
            {nextRole === "admin" ? "Xác nhận cấp Admin" : "Xác nhận gỡ"}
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

      {error && <p className="max-w-xs text-right text-xs text-red-600">{error}</p>}
    </div>
  );
}
