"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

/** Giới hạn tỉ lệ giống Instagram: dọc tối đa 4:5, ngang tối đa 1.91:1 */
function instaRatio(img: GalleryImage) {
  if (!img.width || !img.height) return 4 / 5;
  const r = img.width / img.height;
  return Math.min(1.91, Math.max(0.8, r));
}

export function GalleryView({ layout, images, caption, edit }: Props) {
  const [lightbox, setLightbox] = useState<number | null>(null);
  if (!images.length) return null;

  const open = (i: number) => {
    if (!edit) setLightbox(i);
  };

  const tile = (img: Props["images"][number], i: number, className = "") => (
    <Tile
      key={img.id}
      img={img}
      index={i}
      total={images.length}
      className={className}
      onOpen={() => open(i)}
      edit={edit}
    />
  );

  let body: React.ReactNode;

  switch (layout) {
    case "carousel":
      body = <Carousel images={images} edit={edit} onOpen={open} />;
      break;

    case "grid":
      body = (
        <div className="grid grid-cols-3 gap-[3px]">
          {images.map((img, i) => tile(img, i, "aspect-square"))}
        </div>
      );
      break;

    case "duo":
      body = (
        <div className="grid grid-cols-2 gap-[3px]">
          {images.map((img, i) => tile(img, i, "aspect-[4/5]"))}
        </div>
      );
      break;

    case "mosaic":
      body = (
        <div className="grid grid-flow-dense grid-cols-3 gap-[3px]">
          {images.map((img, i) =>
            tile(
              img,
              i,
              i % 6 === 0
                ? "col-span-2 row-span-2 aspect-square"
                : i % 6 === 4
                  ? "col-span-2 col-start-2 row-span-2 aspect-square"
                  : "aspect-square",
            ),
          )}
        </div>
      );
      break;

    case "single":
    default:
      body = (
        <div className="flex flex-col gap-3">
          {images.map((img, i) => (
            <Tile
              key={img.id}
              img={img}
              index={i}
              total={images.length}
              onOpen={() => open(i)}
              edit={edit}
              style={{ aspectRatio: instaRatio(img) }}
            />
          ))}
        </div>
      );
  }

  return (
    <figure className="vivu-gallery my-8">
      <div className="overflow-hidden rounded-xl">{body}</div>
      {caption && !edit ? (
        <figcaption className="mt-3 text-center text-sm italic text-stone-500">{caption}</figcaption>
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
  className,
  style,
  onOpen,
  edit,
}: {
  img: Props["images"][number];
  index: number;
  total: number;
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
        src={img.src}
        alt={img.alt ?? ""}
        loading="lazy"
        draggable={false}
        className={cn(
          "h-full w-full object-cover transition duration-500",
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
  edit,
  onOpen,
}: {
  images: Props["images"];
  edit?: GalleryEditHandlers;
  onOpen: (i: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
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
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="flex aspect-[4/5] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {images.map((img, i) => (
          <div key={img.id} className="h-full w-full shrink-0 snap-center">
            <Tile
              img={img}
              index={i}
              total={images.length}
              className="h-full w-full"
              onOpen={() => onOpen(i)}
              edit={edit}
            />
          </div>
        ))}
      </div>

      {images.length > 1 && (
        <>
          <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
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
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {images.map((img, i) => (
              <span
                key={img.id}
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition",
                  i === index ? "bg-white" : "bg-white/50",
                )}
              />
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
  const prev = useCallback(() => setI((v) => (v - 1 + images.length) % images.length), [images.length]);
  const next = useCallback(() => setI((v) => (v + 1) % images.length), [images.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose, prev, next]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={images[i].src}
        alt={images[i].alt ?? ""}
        className="max-h-[92vh] max-w-[94vw] object-contain"
        onClick={(e) => e.stopPropagation()}
      />
      <button className="absolute right-5 top-5 text-white/80 hover:text-white" onClick={onClose} aria-label="Đóng">
        <X className="h-7 w-7" />
      </button>
      {images.length > 1 && (
        <>
          <button
            className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            aria-label="Ảnh trước"
          >
            <ChevronLeft className="h-8 w-8" />
          </button>
          <button
            className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            aria-label="Ảnh sau"
          >
            <ChevronRight className="h-8 w-8" />
          </button>
          <span className="absolute bottom-5 left-1/2 -translate-x-1/2 text-sm text-white/70">
            {i + 1} / {images.length}
          </span>
        </>
      )}
    </div>
  );
}
