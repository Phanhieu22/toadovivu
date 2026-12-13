"use client";

import { useEffect, useState } from "react";
import { Eye, X } from "lucide-react";
import type { Post } from "@/lib/types";
import { PostArticle } from "@/components/post/post-article";
import { ModerationButtons } from "./moderation-buttons";

export function AdminPreviewDrawer({ post }: { post: Post }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:text-stone-900"
      >
        <Eye className="h-3.5 w-3.5" /> Đọc toàn bộ bài & ảnh
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs" onClick={() => setOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-4xl flex-col bg-white shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-5 py-3.5">
              <p className="text-sm font-semibold text-stone-800">Xem trước kiểm duyệt</p>
              <div className="flex items-center gap-3">
                <ModerationButtons
                  postId={post.id}
                  status={post.status}
                  authorName={post.author?.full_name}
                />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                  aria-label="Đóng"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <PostArticle post={post} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
