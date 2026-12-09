"use client";

import { useRef } from "react";
import { Node, mergeAttributes, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { GripVertical, ImagePlus, Trash2 } from "lucide-react";
import { GalleryView } from "@/components/gallery/gallery-view";
import { LAYOUTS, LayoutIcon } from "@/components/gallery/layouts";
import type { GalleryLayout } from "@/lib/types";
import { cn } from "@/lib/utils";
import { appendToGallery, type EditorImage, type PendingImage } from "./image-actions";
import { imageFiles } from "./upload";

export interface GalleryOptions {
  /** Biến file thành ảnh chờ chèn (upload ngay, preview tức thì) */
  prepare: ((files: File[]) => PendingImage[]) | null;
  onError: (e: unknown) => void;
}

function GalleryNodeView({ node, updateAttributes, selected, editor, getPos, extension, deleteNode }: NodeViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const images = node.attrs.images as EditorImage[];
  const layout = node.attrs.layout as GalleryLayout;
  const caption = node.attrs.caption as string;
  const options = extension.options as GalleryOptions;
  const editable = editor.isEditable;

  const addFiles = (files: File[]) => {
    const pos = getPos();
    if (!options.prepare || typeof pos !== "number" || !files.length) return;
    appendToGallery(editor, pos, options.prepare(files), options.onError);
  };

  const move = (id: string, dir: -1 | 1) => {
    const idx = images.findIndex((i) => i.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= images.length) return;
    const next = [...images];
    [next[idx], next[target]] = [next[target], next[idx]];
    updateAttributes({ images: next });
  };

  const remove = (id: string) => {
    const next = images.filter((i) => i.id !== id);
    if (!next.length) deleteNode();
    else updateAttributes({ images: next });
  };

  return (
    <NodeViewWrapper
      className={cn(
        "group/gallery relative -mx-3 my-6 rounded-2xl px-3 py-3 transition",
        selected ? "bg-orange-50/70 ring-2 ring-orange-400" : "hover:bg-stone-50",
      )}
      data-gallery=""
    >
      {editable && (
        <div
          contentEditable={false}
          className={cn(
            "absolute -top-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-stone-200 bg-white p-1 shadow-lg transition",
            selected ? "opacity-100" : "pointer-events-none opacity-0 group-hover/gallery:pointer-events-auto group-hover/gallery:opacity-100",
          )}
        >
          <span
            data-drag-handle=""
            draggable
            className="flex h-8 w-7 cursor-grab items-center justify-center text-stone-400 hover:text-stone-700"
            title="Kéo để di chuyển"
          >
            <GripVertical className="h-4 w-4" />
          </span>
          <span className="mx-0.5 h-5 w-px bg-stone-200" />
          {LAYOUTS.map((l) => (
            <button
              key={l.value}
              type="button"
              title={`${l.label} – ${l.hint}`}
              onClick={() => updateAttributes({ layout: l.value })}
              className={cn(
                "flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition",
                layout === l.value ? "bg-stone-900 text-white" : "text-stone-500 hover:bg-stone-100 hover:text-stone-900",
              )}
            >
              <LayoutIcon layout={l.value} className="h-4 w-4" />
              <span className="hidden sm:inline">{l.label}</span>
            </button>
          ))}
          <span className="mx-0.5 h-5 w-px bg-stone-200" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-100"
            title="Thêm ảnh vào khối này"
          >
            <ImagePlus className="h-4 w-4" />
            <span className="hidden sm:inline">Thêm</span>
          </button>
          <button
            type="button"
            onClick={() => deleteNode()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:bg-red-50 hover:text-red-600"
            title="Xoá khối ảnh"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              addFiles(imageFiles(e.target.files));
              e.target.value = "";
            }}
          />
        </div>
      )}

      <div contentEditable={false} className="[&_.vivu-gallery]:my-0">
        <GalleryView
          layout={layout}
          images={images}
          edit={editable ? { onMove: move, onRemove: remove } : undefined}
        />
      </div>

      {editable ? (
        <input
          value={caption}
          onChange={(e) => updateAttributes({ caption: e.target.value })}
          placeholder="Thêm chú thích cho ảnh…"
          className="mt-2 w-full bg-transparent text-center text-sm italic text-stone-500 outline-none placeholder:text-stone-300"
        />
      ) : caption ? (
        <p className="mt-2 text-center text-sm italic text-stone-500">{caption}</p>
      ) : null}
    </NodeViewWrapper>
  );
}

export const Gallery = Node.create<GalleryOptions>({
  name: "gallery",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return { prepare: null, onError: () => {} };
  },

  addAttributes() {
    return {
      layout: {
        default: "single",
        parseHTML: (el) => el.getAttribute("data-layout") ?? "single",
        renderHTML: (attrs) => ({ "data-layout": attrs.layout }),
      },
      images: {
        default: [],
        parseHTML: (el) => {
          try {
            return JSON.parse(el.getAttribute("data-images") ?? "[]");
          } catch {
            return [];
          }
        },
        renderHTML: (attrs) => ({ "data-images": JSON.stringify(attrs.images ?? []) }),
      },
      caption: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-caption") ?? "",
        renderHTML: (attrs) => ({ "data-caption": attrs.caption }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-gallery]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-gallery": "" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(GalleryNodeView);
  },
});
