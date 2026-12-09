"use client";

import { useRef, useState } from "react";
import { Check, ImageUp, Loader2, Star, X, AlertCircle } from "lucide-react";
import type { GalleryLayout } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LAYOUTS, LayoutIcon, suggestLayout } from "@/components/gallery/layouts";
import { imageFiles, type UploadResult } from "./upload";

export interface TrayItem {
  id: string;
  preview: string;
  status: "uploading" | "done" | "error";
  result?: UploadResult;
  promise: Promise<UploadResult>;
}

export const TRAY_MIME = "application/x-vivu-tray";

export function PhotoTray({
  items,
  onFiles,
  onInsert,
  onSetCover,
  onRemove,
}: {
  items: TrayItem[];
  onFiles: (files: File[]) => void;
  onInsert: (ids: string[], layout: GalleryLayout) => void;
  onSetCover: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [layout, setLayout] = useState<GalleryLayout | null>(null);
  const [over, setOver] = useState(false);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const effectiveLayout = layout ?? suggestLayout(selected.length);

  return (
    <div className="flex h-full flex-col">
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setOver(true);
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onFiles(imageFiles(e.dataTransfer.files));
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition",
          over ? "border-orange-500 bg-orange-50" : "border-stone-200 hover:border-stone-300 hover:bg-stone-50",
        )}
      >
        <ImageUp className="h-6 w-6 text-stone-400" />
        <p className="text-sm font-medium text-stone-700">Thả ảnh vào kho</p>
        <p className="text-xs text-stone-400">Tải lên trước, chèn vào bài sau. Ảnh tự nén về WebP.</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            onFiles(imageFiles(e.target.files));
            e.target.value = "";
          }}
        />
      </div>

      {items.length > 0 && (
        <p className="mt-4 text-xs text-stone-400">
          Bấm để chọn nhiều ảnh, hoặc <b className="text-stone-500">kéo ảnh thả thẳng vào bài viết</b>.
        </p>
      )}

      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {items.map((it) => {
          const order = selected.indexOf(it.id);
          return (
            <div
              key={it.id}
              draggable={it.status !== "error"}
              onDragStart={(e) => {
                const ids = order >= 0 ? selected : [it.id];
                e.dataTransfer.setData(TRAY_MIME, JSON.stringify(ids));
                e.dataTransfer.effectAllowed = "copy";
              }}
              onClick={() => it.status !== "error" && toggle(it.id)}
              className={cn(
                "group relative aspect-square cursor-pointer overflow-hidden rounded-lg bg-stone-100",
                order >= 0 && "ring-2 ring-orange-500 ring-offset-1",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={it.result?.url ?? it.preview}
                alt=""
                draggable={false}
                className={cn("h-full w-full object-cover", it.status === "uploading" && "opacity-50")}
              />
              {it.status === "uploading" && (
                <Loader2 className="absolute inset-0 m-auto h-5 w-5 animate-spin text-white drop-shadow" />
              )}
              {it.status === "error" && (
                <div className="absolute inset-0 flex items-center justify-center bg-red-900/50">
                  <AlertCircle className="h-5 w-5 text-white" />
                </div>
              )}
              <span
                className={cn(
                  "absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-semibold",
                  order >= 0
                    ? "border-orange-500 bg-orange-500 text-white"
                    : "border-white/90 bg-black/20 opacity-0 group-hover:opacity-100",
                )}
              >
                {order >= 0 ? order + 1 : <Check className="h-3 w-3 text-white" />}
              </span>
              <div className="absolute inset-x-1 bottom-1 flex justify-between opacity-0 transition group-hover:opacity-100">
                {it.status === "done" ? (
                  <button
                    type="button"
                    title="Đặt làm ảnh bìa"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetCover(it.id);
                    }}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-orange-600"
                  >
                    <Star className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  title="Bỏ khỏi kho"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelected((s) => s.filter((x) => x !== it.id));
                    onRemove(it.id);
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-red-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {selected.length > 0 && (
        <div className="sticky bottom-0 mt-4 rounded-xl border border-stone-200 bg-white p-3 shadow-lg">
          <p className="mb-2 text-xs font-medium text-stone-500">Bố cục cho {selected.length} ảnh</p>
          <div className="grid grid-cols-5 gap-1">
            {LAYOUTS.map((l) => (
              <button
                key={l.value}
                type="button"
                title={l.hint}
                onClick={() => setLayout(l.value)}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-medium transition",
                  effectiveLayout === l.value ? "bg-stone-900 text-white" : "text-stone-500 hover:bg-stone-100",
                )}
              >
                <LayoutIcon layout={l.value} className="h-4 w-4" />
                {l.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setSelected([])}
              className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:bg-stone-100"
            >
              Bỏ chọn
            </button>
            <button
              type="button"
              onClick={() => {
                onInsert(selected, effectiveLayout);
                setSelected([]);
                setLayout(null);
              }}
              className="flex-1 rounded-lg bg-orange-600 py-2 text-sm font-semibold text-white hover:bg-orange-700"
            >
              Chèn {selected.length} ảnh vào bài
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
