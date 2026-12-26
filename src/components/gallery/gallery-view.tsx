"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Trash2,
  X,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import type { GalleryImage, GalleryLayout } from "@/lib/types";
import { optimizeImageUrl } from "@/container/media";
import type { MediaVariantPreset } from "@/core/domain/media";
import { cn } from "@/lib/utils";

export interface GalleryEditHandlers {
  onRemove: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
}

interface Props {
  layout: GalleryLayout;
  images: (GalleryImage & { uploading?: boolean })[];
  caption?: string;
  edit?: GalleryEditHandlers;
}

/** Chiều cao tối đa của một ảnh/carousel để luôn nằm gọn trong màn hình */
const MAX_MEDIA_HEIGHT = "80svh";

/** Giới hạn tỉ lệ giống Instagram: dọc tối đa 4:5, ngang tối đa 1.91:1 */
function instaRatio(img: GalleryImage | undefined) {
  if (!img?.width || !img?.height) return 4 / 5;
  const r = img.width / img.height;
  return Math.min(1.91, Math.max(0.8, r));
}

/** Rộng tối đa sao cho chiều cao không vượt MAX_MEDIA_HEIGHT */
function cappedWidth(ratio: number) {
  return `min(100%, calc(${MAX_MEDIA_HEIGHT} * ${ratio.toFixed(4)}))`;
}

/**
 * Lưới 6 cột ảo: ô thường chiếm 2 cột (vuông). Hàng cuối không đủ 3 ảnh
 * thì các ảnh còn lại chia đôi hàng (3:2) để không chừa ô trống.
 */
function gridTileClass(i: number, n: number) {
  if (n === 1) return "col-span-6 aspect-[3/2]";
  const rest = n % 3;
  if (rest === 2 && i >= n - 2) return "col-span-3 aspect-[3/2]";
  if (rest === 1 && i >= n - 4) return "col-span-3 aspect-[3/2]";
  return "col-span-2 aspect-square";
}

/** Đôi: ảnh lẻ cuối cùng trải hết chiều ngang, giữ cùng chiều cao hàng (8:5) */
function duoTileClass(i: number, n: number) {
  if (n % 2 === 1 && i === n - 1) return "col-span-2 aspect-[8/5]";
  return "aspect-[4/5]";
}

/**
 * Mosaic: chia nhóm 3 ảnh (1 lớn 2x2 + 2 nhỏ), xen kẽ trái/phải.
 * Nhóm cuối thiếu ảnh được trải ngang để lấp đầy hàng.
 */
function mosaicTileClass(i: number, n: number) {
  const chunk = Math.floor(i / 3);
  const j = i % 3;
  const chunkSize = Math.min(3, n - chunk * 3);
  if (chunkSize === 1) return "col-span-3 aspect-[3/2]";
  if (chunkSize === 2) return j === 0 ? "col-span-2 aspect-[2/1]" : "aspect-square";
  if (j === 0) return chunk % 2 === 0 ? "col-span-2 row-span-2" : "col-span-2 col-start-2 row-span-2";
  return "aspect-square";
}

export function GalleryView({ layout, images, caption, edit }: Props) {
  const [lightbox, setLightbox] = useState<number | null>(null);
  if (!images.length) return null;

  const open = (i: number) => {
    if (!edit) setLightbox(i);
  };

  const tilePreset: MediaVariantPreset =
    layout === "single" || layout === "carousel" ? "hero" : "gallery";

  const tile = (img: Props["images"][number], i: number, className = "") => (
    <Tile
      key={img.id}
      img={img}
      index={i}
      total={images.length}
      preset={tilePreset}
      className={className}
      onOpen={() => open(i)}
      edit={edit}
    />
  );

  const n = images.length;
  const frame = "vivu-gallery-frame overflow-hidden rounded-xl";
  let body: React.ReactNode;

  switch (layout) {
    case "carousel": {
      const ratio = instaRatio(images[0]);
      body = (
        <div className={cn(frame, "mx-auto")} style={{ width: cappedWidth(ratio) }}>
          <Carousel images={images} ratio={ratio} edit={edit} onOpen={open} />
        </div>
      );
      break;
    }

    case "grid":
      body = (
        <div className={cn(frame, "grid grid-cols-6 gap-[3px]")}>
          {images.map((img, i) => tile(img, i, gridTileClass(i, n)))}
        </div>
      );
      break;

    case "duo":
      body = (
        <div className={cn(frame, "grid grid-cols-2 gap-[3px]")}>
          {images.map((img, i) => tile(img, i, duoTileClass(i, n)))}
        </div>
      );
      break;

    case "mosaic":
      body = (
        <div className={cn(frame, "grid grid-flow-dense grid-cols-3 gap-[3px]")}>
          {images.map((img, i) => tile(img, i, mosaicTileClass(i, n)))}
        </div>
      );
      break;

    case "single":
    default:
      body = (
        <div className="flex flex-col gap-3">
          {images.map((img, i) => {
            const ratio = instaRatio(img);
            return (
              <Tile
                key={img.id}
                img={img}
                index={i}
                total={n}
                preset="hero"
                className="vivu-gallery-frame mx-auto rounded-xl"
                onOpen={() => open(i)}
                edit={edit}
                style={{ aspectRatio: ratio, width: cappedWidth(ratio) }}
              />
            );
          })}
        </div>
      );
  }

  return (
    <figure className="vivu-gallery my-8">
      {body}
      {caption && !edit ? (
        <figcaption className="mt-3 px-5 text-center text-sm italic text-stone-500 sm:px-0">{caption}</figcaption>
      ) : null}
      {lightbox !== null && (
        <Lightbox images={images} start={lightbox} onClose={() => setLightbox(null)} />
      )}
    </figure>
  );
}

function Tile({
  img,
  index,
  total,
  preset = "gallery",
  className,
  style,
  onOpen,
  edit,
}: {
  img: Props["images"][number];
  index: number;
  total: number;
  preset?: MediaVariantPreset;
  className?: string;
  style?: React.CSSProperties;
  onOpen: () => void;
  edit?: GalleryEditHandlers;
}) {
  return (
    <div
      className={cn(
        "group/tile relative overflow-hidden bg-stone-100",
        !edit && "cursor-zoom-in",
        className,
      )}
      style={style}
      onClick={onOpen}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={optimizeImageUrl(img.src, preset)}
        alt={img.alt ?? ""}
        loading="lazy"
        decoding="async"
        draggable={false}
        className={cn(
          "absolute inset-0 h-full w-full object-cover transition duration-500",
          !edit && "group-hover/tile:scale-[1.03]",
          img.uploading && "opacity-60 blur-[1px]",
        )}
      />
      {img.uploading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang tải lên
          </span>
        </div>
      )}
      {edit && (
        <TileControls id={img.id} index={index} total={total} edit={edit} />
      )}
    </div>
  );
}

function TileControls({
  id,
  index,
  total,
  edit,
}: {
  id: string;
  index: number;
  total: number;
  edit: GalleryEditHandlers;
}) {
  const btn =
    "flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/80 disabled:opacity-30";
  return (
    <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover/tile:opacity-100">
      {total > 1 && (
        <>
          <button
            type="button"
            className={btn}
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              edit.onMove(id, -1);
            }}
            title="Lên trước"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className={btn}
            disabled={index === total - 1}
            onClick={(e) => {
              e.stopPropagation();
              edit.onMove(id, 1);
            }}
            title="Ra sau"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </>
      )}
      <button
        type="button"
        className={cn(btn, "hover:bg-red-600")}
        onClick={(e) => {
          e.stopPropagation();
          edit.onRemove(id);
        }}
        title="Xoá ảnh"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function Carousel({
  images,
  ratio,
  edit,
  onOpen,
}: {
  images: Props["images"];
  ratio: number;
  edit?: GalleryEditHandlers;
  onOpen: (i: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(0);

  const go = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const next = Math.max(0, Math.min(images.length - 1, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div className="group/carousel relative bg-stone-100">
      <div
        ref={ref}
        role="region"
        aria-roledescription="carousel"
        aria-label={`Bộ ảnh, ${images.length} ảnh`}
        tabIndex={edit ? undefined : 0}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        onKeyDown={(e) => {
          if (edit) return;
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            go(index - 1);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            go(index + 1);
          }
        }}
        onPointerDown={(e) => {
          pointerStart.current = { x: e.clientX, y: e.clientY };
        }}
        onClickCapture={(e) => {
          // Kéo/vuốt để cuộn thì không mở lightbox
          const s = pointerStart.current;
          if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 6) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        style={{ aspectRatio: ratio }}
        className="flex snap-x snap-mandatory overflow-x-auto outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500 [&::-webkit-scrollbar]:hidden"
      >
        {images.map((img, i) => (
          <div
            key={img.id}
            className="h-full w-full shrink-0 snap-center"
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${images.length}`}
          >
            <Tile
              img={img}
              index={i}
              total={images.length}
              preset="hero"
              className="h-full w-full"
              onOpen={() => onOpen(i)}
              edit={edit}
            />
          </div>
        ))}
      </div>

      {images.length > 1 && (
        <>
          <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
            {index + 1}/{images.length}
          </span>
          {index > 0 && (
            <button
              type="button"
              onClick={() => go(index - 1)}
              className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-800 shadow transition hover:bg-white"
              aria-label="Ảnh trước"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          {index < images.length - 1 && (
            <button
              type="button"
              onClick={() => go(index + 1)}
              className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-800 shadow transition hover:bg-white"
              aria-label="Ảnh sau"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2">
            {images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Xem ảnh ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                className="group/dot p-1"
              >
                <span
                  className={cn(
                    "block h-1.5 w-1.5 rounded-full shadow-sm transition",
                    i === index ? "bg-white" : "bg-white/50 group-hover/dot:bg-white/80",
                  )}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Lightbox({
  images,
  start,
  onClose,
}: {
  images: Props["images"];
  start: number;
  onClose: () => void;
}) {
  const [i, setI] = useState(start);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const prev = useCallback(() => setI((v) => (v - 1 + images.length) % images.length), [images.length]);
  const next = useCallback(() => setI((v) => (v + 1) % images.length), [images.length]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
      if (e.key === "Tab" && dialogRef.current) {
        // Giữ focus trong dialog
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>("button");
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose, prev, next]);

  const navBtn =
    "absolute rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white bottom-4 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2";

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Ảnh ${i + 1} trên ${images.length}`}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95"
      onClick={onClose}
      onTouchStart={(e) => {
        const t = e.touches[0];
        touchStart.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const s = touchStart.current;
        touchStart.current = null;
        if (!s || images.length < 2) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - s.x;
        const dy = t.clientY - s.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
          if (dx > 0) prev();
          else next();
        }
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={images[i].src}
        alt={images[i].alt ?? ""}
        className="max-h-[80svh] max-w-[94vw] select-none object-contain sm:max-h-[92vh]"
        draggable={false}
        onClick={(e) => e.stopPropagation()}
      />
      <button
        ref={closeRef}
        type="button"
        className="absolute right-4 top-4 rounded-full p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
        onClick={onClose}
        aria-label="Đóng"
      >
        <X className="h-7 w-7" />
      </button>
      {images.length > 1 && (
        <>
          <button
            type="button"
            className={cn(navBtn, "left-4")}
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            aria-label="Ảnh trước"
          >
            <ChevronLeft className="h-8 w-8" />
          </button>
          <button
            type="button"
            className={cn(navBtn, "right-4")}
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            aria-label="Ảnh sau"
          >
            <ChevronRight className="h-8 w-8" />
          </button>
          <span
            className="absolute bottom-7 left-1/2 -translate-x-1/2 text-sm text-white/70 sm:bottom-5"
            aria-live="polite"
          >
            {i + 1} / {images.length}
          </span>
        </>
      )}
    </div>,
    document.body,
  );
}
