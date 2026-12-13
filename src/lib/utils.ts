import type { DocNode } from "./types";

export function slugify(input: string) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function randomId(len = 6) {
  return Math.random().toString(36).slice(2, 2 + len);
}

/** Lấy text thuần từ doc Tiptap để làm excerpt */
export function docToText(node: DocNode | undefined, max = 220): string {
  if (!node) return "";
  const parts: string[] = [];
  const walk = (n: DocNode) => {
    if (parts.join(" ").length > max) return;
    if (n.type === "text" && n.text) parts.push(n.text);
    n.content?.forEach(walk);
  };
  walk(node);
  const text = parts.join(" ").replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max).trimEnd() + "…" : text;
}

/** Tất cả ảnh trong doc */
export function docImages(node: DocNode | undefined): string[] {
  const out: string[] = [];
  const walk = (n: DocNode) => {
    if (n.type === "gallery") {
      const imgs = (n.attrs?.images as { src: string }[] | undefined) ?? [];
      imgs.forEach((i) => out.push(i.src));
    }
    n.content?.forEach(walk);
  };
  if (node) walk(node);
  return out;
}

/** Ước tính số phút đọc: ~200 từ/phút + ~8 giây mỗi ảnh */
export function readingMinutes(node: DocNode | undefined): number {
  if (!node) return 1;
  let words = 0;
  let images = 0;
  const walk = (n: DocNode) => {
    if (n.type === "text" && n.text) words += n.text.trim().split(/\s+/).filter(Boolean).length;
    if (n.type === "gallery") images += ((n.attrs?.images as unknown[] | undefined) ?? []).length;
    n.content?.forEach(walk);
  };
  walk(node);
  return Math.max(1, Math.round(words / 200 + (images * 8) / 60));
}

export function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatDateTime(iso: string | null) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));
}

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/** Chủ động giữ nhịp nghỉ ngắn tạo cảm giác thư thái ("chill") khi mở bài viết */
export function chillDelay(ms = 600): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
