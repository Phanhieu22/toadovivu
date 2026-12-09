"use client";

import type { Editor } from "@tiptap/react";
import type { DocNode, GalleryImage, GalleryLayout } from "@/lib/types";
import { randomId } from "@/lib/utils";
import { suggestLayout } from "@/components/gallery/layouts";
import type { UploadResult } from "./upload";

export type EditorImage = GalleryImage & { uploading?: boolean };

/** Ảnh sắp chèn: có thể đã có URL thật, hoặc đang tải (preview blob + promise) */
export interface PendingImage {
  src: string;
  width?: number;
  height?: number;
  promise?: Promise<UploadResult>;
}

function toEditorImages(items: PendingImage[]): { images: EditorImage[]; jobs: [string, Promise<UploadResult>][] } {
  const jobs: [string, Promise<UploadResult>][] = [];
  const images = items.map((it) => {
    const id = randomId(10);
    if (it.promise) jobs.push([id, it.promise]);
    return { id, src: it.src, width: it.width, height: it.height, uploading: !!it.promise };
  });
  return { images, jobs };
}

function track(editor: Editor, jobs: [string, Promise<UploadResult>][], onError?: (e: unknown) => void) {
  for (const [id, promise] of jobs) {
    promise
      .then((res) => patchImage(editor, id, { src: res.url, width: res.width, height: res.height, uploading: false }))
      .catch((e) => {
        removeImage(editor, id);
        onError?.(e);
      });
  }
}

/** Chèn một khối ảnh mới (tại vị trí pos hoặc con trỏ hiện tại) */
export function insertGallery(
  editor: Editor,
  items: PendingImage[],
  opts: { layout?: GalleryLayout; pos?: number; onError?: (e: unknown) => void } = {},
) {
  if (!items.length) return;
  const { images, jobs } = toEditorImages(items);
  const node = {
    type: "gallery",
    attrs: { layout: opts.layout ?? suggestLayout(images.length), images, caption: "" },
  };
  const chain = editor.chain().focus();
  if (typeof opts.pos === "number") chain.insertContentAt(opts.pos, node);
  else chain.insertContent(node);
  chain.run();
  track(editor, jobs, opts.onError);
}

/** Thêm ảnh vào một khối ảnh có sẵn */
export function appendToGallery(
  editor: Editor,
  pos: number,
  items: PendingImage[],
  onError?: (e: unknown) => void,
) {
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== "gallery") return;
  const { images, jobs } = toEditorImages(items);
  const all = [...(node.attrs.images as EditorImage[]), ...images];
  let layout = node.attrs.layout as GalleryLayout;
  if (layout === "single" && all.length > 1 && (node.attrs.images as EditorImage[]).length <= 1) {
    layout = suggestLayout(all.length);
  }
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, images: all, layout }));
  track(editor, jobs, onError);
}

function mapGalleries(editor: Editor, fn: (images: EditorImage[]) => EditorImage[] | null) {
  const { state } = editor;
  let tr = state.tr;
  let changed = false;
  const deletions: { from: number; to: number }[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== "gallery") return true;
    const images = node.attrs.images as EditorImage[];
    const next = fn(images);
    if (next && next !== images) {
      changed = true;
      if (next.length === 0) deletions.push({ from: pos, to: pos + node.nodeSize });
      else tr = tr.setNodeMarkup(pos, undefined, { ...node.attrs, images: next });
    }
    return false;
  });
  deletions.reverse().forEach((d) => (tr = tr.delete(d.from, d.to)));
  if (changed && !editor.isDestroyed) {
    tr.setMeta("addToHistory", false);
    editor.view.dispatch(tr);
  }
}

export function patchImage(editor: Editor, id: string, patch: Partial<EditorImage>) {
  if (editor.isDestroyed) return;
  mapGalleries(editor, (images) =>
    images.some((i) => i.id === id) ? images.map((i) => (i.id === id ? { ...i, ...patch } : i)) : null,
  );
}

export function removeImage(editor: Editor, id: string) {
  if (editor.isDestroyed) return;
  mapGalleries(editor, (images) =>
    images.some((i) => i.id === id) ? images.filter((i) => i.id !== id) : null,
  );
}

/** Bỏ ảnh đang tải / blob trước khi lưu lên server */
export function cleanDoc(doc: DocNode): DocNode {
  const walk = (n: DocNode): DocNode | null => {
    if (n.type === "gallery") {
      const images = ((n.attrs?.images as EditorImage[]) ?? [])
        .filter((i) => !i.uploading && i.src && !i.src.startsWith("blob:"))
        .map((i) => ({ id: i.id, src: i.src, alt: i.alt, width: i.width, height: i.height }));
      if (!images.length) return null;
      return { ...n, attrs: { ...n.attrs, images } };
    }
    if (!n.content) return n;
    return { ...n, content: n.content.map(walk).filter(Boolean) as DocNode[] };
  };
  return walk(doc) ?? { type: "doc", content: [] };
}

export function countUploading(doc: DocNode): number {
  let count = 0;
  const walk = (n: DocNode) => {
    if (n.type === "gallery") {
      count += ((n.attrs?.images as EditorImage[]) ?? []).filter((i) => i.uploading).length;
    }
    n.content?.forEach(walk);
  };
  walk(doc);
  return count;
}
