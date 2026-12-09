"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  Eye,
  ImagePlus,
  Images,
  Loader2,
  MapPin,
  Mountain,
  PenLine,
  RefreshCw,
  Send,
  Trash2,
  UtensilsCrossed,
  X,
  BadgeCheck,
} from "lucide-react";
import type { Category, DocNode, GalleryLayout, Post, PostStatus } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/types";
import { PROVINCES } from "@/lib/provinces";
import { cn, docImages, randomId } from "@/lib/utils";
import { PostArticle } from "@/components/post/post-article";
import { savePost, submitPost } from "@/app/write/actions";
import { approvePost } from "@/app/(site)/admin/actions";
import { Gallery } from "./gallery-extension";
import { EditorToolbar } from "./toolbar";
import { PhotoTray, TRAY_MIME, type TrayItem } from "./photo-tray";
import { createUploader, imageFiles } from "./upload";
import {
  appendToGallery,
  cleanDoc,
  countUploading,
  insertGallery,
  type PendingImage,
} from "./image-actions";

type SaveState = "idle" | "saving" | "saved" | "error";

interface Props {
  userId: string;
  isAdmin: boolean;
  initial: Post | null;
  author: { full_name: string | null; avatar_url: string | null };
  demoMode?: boolean;
}

export function PostEditor({ userId, isAdmin, initial, author, demoMode = false }: Props) {
  const router = useRouter();
  // ---------- form state ----------
  const [title, setTitle] = useState(initial?.title ?? "");
  const [category, setCategory] = useState<Category>(initial?.category ?? "food");
  const [province, setProvince] = useState(initial?.province ?? "");
  const [placeName, setPlaceName] = useState(initial?.place_name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [coverUrl, setCoverUrl] = useState<string | null>(initial?.cover_url ?? null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  const [status, setStatus] = useState<PostStatus>(initial?.status ?? "draft");
  const [saveState, setSaveState] = useState<SaveState>(initial ? "saved" : "idle");
  const [savedAt, setSavedAt] = useState<Date | null>(initial ? new Date(initial.updated_at) : null);
  const [docVersion, setDocVersion] = useState(0);
  const [stats, setStats] = useState({ words: 0, uploading: 0, galleries: 0, textLen: 0 });
  const [preview, setPreview] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<null | "pending" | "published">(null);
  const [toast, setToast] = useState<{ msg: string; tone: "error" | "info" } | null>(null);

  const postIdRef = useRef<string | null>(initial?.id ?? null);
  const dirtyRef = useRef(false);
  const saveChain = useRef<Promise<string | null>>(Promise.resolve(initial?.id ?? null));
  const editorRef = useRef<Editor | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const notify = useCallback((msg: string, tone: "error" | "info" = "error") => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast(null), 4500);
  }, []);

  const markDirty = () => {
    dirtyRef.current = true;
  };

  // ---------- photo tray ----------
  const uploader = useMemo(() => createUploader(userId), [userId]);
  const [tray, setTray] = useState<TrayItem[]>(() =>
    docImages(initial?.content).map((src) => ({
      id: randomId(10),
      preview: src,
      status: "done" as const,
      result: { url: src, width: 0, height: 0 },
      promise: Promise.resolve({ url: src, width: 0, height: 0 }),
    })),
  );
  const trayRef = useRef(tray);
  useEffect(() => {
    trayRef.current = tray;
  }, [tray]);

  const addToTray = useCallback(
    (files: File[]): TrayItem[] => {
      const items: TrayItem[] = files.map((file) => {
        const id = randomId(10);
        const promise = uploader(file);
        promise
          .then((result) =>
            setTray((t) => t.map((x) => (x.id === id ? { ...x, status: "done", result } : x))),
          )
          .catch(() => setTray((t) => t.map((x) => (x.id === id ? { ...x, status: "error" } : x))));
        return { id, preview: URL.createObjectURL(file), status: "uploading", promise };
      });
      setTray((t) => [...items, ...t]);
      return items;
    },
    [uploader],
  );

  const toPending = (items: TrayItem[]): PendingImage[] =>
    items
      .filter((it) => it.status !== "error")
      .map((it) =>
        it.status === "done" && it.result
          ? { src: it.result.url, width: it.result.width || undefined, height: it.result.height || undefined }
          : { src: it.preview, promise: it.promise },
      );

  const prepareFiles = useCallback((files: File[]) => toPending(addToTray(files)), [addToTray]);

  const onUploadError = useCallback(
    (e: unknown) => notify(`Tải ảnh thất bại: ${(e as Error)?.message ?? "lỗi không xác định"}`),
    [notify],
  );

  // ---------- editor ----------
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        codeBlock: false,
        code: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === "heading"
            ? "Tiêu đề mục…"
            : "Kể câu chuyện của bạn… Kéo thả, dán (⌘V) hoặc bấm “Chèn ảnh” để thêm ảnh ngay.",
      }),
      Gallery.configure({
        prepare: prepareFiles,
        onError: onUploadError,
      }),
    ],
    content: initial?.content ?? "",
    editorProps: {
      attributes: { class: "vivu-prose vivu-editor min-h-[50vh] pb-40 focus:outline-none" },
      handleDrop: (view, event, _slice, moved) => {
        const ed = editorRef.current;
        const dt = event.dataTransfer;
        if (moved || !ed || !dt) return false;
        setDragOver(false);

        let items: PendingImage[] = [];
        const trayData = dt.getData(TRAY_MIME);
        if (trayData) {
          const ids: string[] = JSON.parse(trayData);
          items = toPending(trayRef.current.filter((t) => ids.includes(t.id)));
        } else {
          const files = imageFiles(dt.files);
          if (!files.length) return false;
          items = prepareFiles(files);
        }
        if (!items.length) return false;
        event.preventDefault();

        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (coords && coords.inside >= 0) {
          const target = view.state.doc.nodeAt(coords.inside);
          if (target?.type.name === "gallery") {
            appendToGallery(ed, coords.inside, items, onUploadError);
            return true;
          }
        }
        let pos = coords?.pos ?? view.state.selection.from;
        const $pos = view.state.doc.resolve(pos);
        if ($pos.depth > 0) {
          const block = $pos.node(1);
          pos = block.isTextblock && block.content.size === 0 ? $pos.before(1) : $pos.after(1);
        }
        insertGallery(ed, items, { pos, onError: onUploadError });
        return true;
      },
      handlePaste: (_view, event) => {
        const ed = editorRef.current;
        const files = imageFiles(event.clipboardData?.files);
        if (!ed || !files.length) return false;
        event.preventDefault();
        insertGallery(ed, prepareFiles(files), { onError: onUploadError });
        return true;
      },
    },
    onCreate: ({ editor: e }) => {
      editorRef.current = e;
      updateStats(e);
    },
    onUpdate: ({ editor: e }) => {
      dirtyRef.current = true;
      setDocVersion((v) => v + 1);
      updateStats(e);
    },
  });

  function updateStats(e: Editor) {
    const json = e.getJSON() as DocNode;
    const text = e.getText();
    let galleries = 0;
    e.state.doc.descendants((n) => {
      if (n.type.name === "gallery") galleries++;
      return n.isBlock && n.type.name !== "gallery";
    });
    setStats({
      words: text.split(/\s+/).filter(Boolean).length,
      uploading: countUploading(json),
      galleries,
      textLen: text.trim().length,
    });
  }

  // ---------- saving ----------
  const latest = useRef({ title, category, province, placeName, address, coverUrl });
  useEffect(() => {
    latest.current = { title, category, province, placeName, address, coverUrl };
  }, [title, category, province, placeName, address, coverUrl]);

  const save = useCallback((): Promise<string | null> => {
    if (demoMode) {
      dirtyRef.current = false;
      setSavedAt(new Date());
      setSaveState("saved");
      return Promise.resolve("demo");
    }
    const run = async (): Promise<string | null> => {
      const ed = editorRef.current;
      if (!ed) return null;
      const f = latest.current;
      dirtyRef.current = false;
      setSaveState("saving");
      const res = await savePost({
        id: postIdRef.current,
        title: f.title,
        category: f.category,
        province: f.province || null,
        place_name: f.placeName || null,
        address: f.address || null,
        cover_url: f.coverUrl,
        content: cleanDoc(ed.getJSON() as DocNode),
      });
      if (!res.ok) {
        dirtyRef.current = true;
        setSaveState("error");
        notify(`Không lưu được: ${res.error}`);
        return null;
      }
      if (!postIdRef.current) {
        postIdRef.current = res.data.id;
        window.history.replaceState(null, "", `/write/${res.data.id}`);
      }
      setStatus(res.data.status);
      setSavedAt(new Date());
      setSaveState("saved");
      return res.data.id;
    };
    saveChain.current = saveChain.current.then(run, run);
    return saveChain.current;
  }, [notify, demoMode]);

  // Tự động lưu nháp (không áp dụng cho bài đã đăng – tránh ẩn bài ngoài ý muốn)
  useEffect(() => {
    if (!dirtyRef.current || status === "published") return;
    const ed = editorRef.current;
    const empty = !title.trim() && (!ed || ed.isEmpty) && !coverUrl;
    if (empty) return;
    const t = window.setTimeout(save, 1500);
    return () => window.clearTimeout(t);
  }, [title, category, province, placeName, address, coverUrl, docVersion, status, save]);

  // Cảnh báo khi rời trang lúc còn thay đổi chưa lưu
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current || stats.uploading > 0) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [stats.uploading]);

  // ⌘⇧I = chèn ảnh, ⌘S = lưu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && e.key.toLowerCase() === "i") {
        e.preventDefault();
        fileInputRef.current?.click();
      } else if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  // ---------- cover ----------
  const setCoverFromFile = (file: File) => {
    const [item] = addToTray([file]);
    setCoverPreview(item.preview);
    item.promise
      .then((r) => {
        setCoverUrl(r.url);
        markDirty();
      })
      .catch(onUploadError)
      .finally(() => setCoverPreview(null));
  };

  const setCoverFromTray = (id: string) => {
    const it = trayRef.current.find((t) => t.id === id);
    if (it?.result) {
      setCoverUrl(it.result.url);
      markDirty();
      notify("Đã đặt làm ảnh bìa", "info");
    }
  };

  // ---------- submit ----------
  const checks = [
    { ok: title.trim().length >= 5, label: "Tiêu đề hấp dẫn (≥ 5 ký tự)" },
    { ok: !!placeName.trim(), label: "Tên địa điểm" },
    { ok: !!province, label: "Tỉnh / thành phố" },
    { ok: stats.textLen >= 50, label: "Nội dung review (≥ 50 ký tự)" },
    { ok: !!coverUrl || stats.galleries > 0, label: "Có ảnh bìa hoặc ảnh trong bài" },
  ];
  const ready = checks.every((c) => c.ok) && stats.uploading === 0;

  async function submit(publishNow = false) {
    if (stats.uploading > 0) return notify("Đợi ảnh tải lên xong nhé…", "info");
    const missing = checks.find((c) => !c.ok);
    if (missing) {
      setTrayOpen(true);
      return notify(`Còn thiếu: ${missing.label}`);
    }
    if (demoMode) {
      return notify("Hãy kết nối Supabase trong .env.local để gửi duyệt & lưu bài lên hệ thống.", "info");
    }
    if (status === "published" && !publishNow) {
      if (!confirm("Bài đã đăng sẽ tạm ẩn cho đến khi admin duyệt lại. Tiếp tục?")) return;
    }
    setSubmitting(true);
    try {
      const id = await save();
      if (!id) return;
      if (publishNow && isAdmin) {
        const res = await approvePost(id);
        if (!res.ok) return notify(res.error);
        setStatus("published");
        setDone("published");
      } else {
        const res = await submitPost(id);
        if (!res.ok) return notify(res.error);
        setStatus(res.data.status);
        setDone("pending");
      }
    } finally {
      setSubmitting(false);
    }
  }

  // ---------- render ----------
  const pickImages = () => fileInputRef.current?.click();
  const coverSrc = coverPreview ?? coverUrl;

  const saveLabel =
    saveState === "saving"
      ? "Đang lưu…"
      : saveState === "error"
        ? "Lưu thất bại"
        : saveState === "saved" && savedAt
          ? `Đã lưu ${savedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`
          : "Chưa lưu";

  const sidebar = (
    <div className="flex flex-col gap-6">
      <section>
        <h3 className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-stone-400">
          Trước khi gửi duyệt
          <span className="font-medium normal-case tracking-normal text-stone-500">
            {checks.filter((c) => c.ok).length}/{checks.length}
          </span>
        </h3>
        <ul className="space-y-2">
          {checks.map((c) => (
            <li key={c.label} className={cn("flex items-center gap-2 text-sm", c.ok ? "text-stone-700" : "text-stone-400")}>
              {c.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <Circle className="h-4 w-4 shrink-0" />
              )}
              {c.label}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-400">
          <Images className="h-4 w-4" /> Kho ảnh
          {tray.length > 0 && <span className="font-medium normal-case tracking-normal">· {tray.length}</span>}
        </h3>
        <PhotoTray
          items={tray}
          onFiles={(files) => addToTray(files)}
          onInsert={(ids, layout: GalleryLayout) => {
            const ed = editorRef.current;
            if (!ed) return;
            const items = ids.map((id) => tray.find((t) => t.id === id)!).filter(Boolean);
            insertGallery(ed, toPending(items), { layout, onError: onUploadError });
            setTrayOpen(false);
          }}
          onSetCover={setCoverFromTray}
          onRemove={(id) => setTray((t) => t.filter((x) => x.id !== id))}
        />
      </section>

      <section className="rounded-xl bg-stone-50 p-4 text-xs leading-relaxed text-stone-500">
        <p className="mb-1.5 font-semibold text-stone-700">Mẹo soạn thảo</p>
        <ul className="list-disc space-y-1 pl-4">
          <li>Kéo thả hoặc dán ảnh (⌘V) thẳng vào bài – ảnh hiện ngay, tải lên chạy nền.</li>
          <li>Thả ảnh lên một khối ảnh có sẵn để gộp thành carousel / lưới.</li>
          <li>Rê chuột vào khối ảnh để đổi bố cục, sắp xếp, thêm chú thích.</li>
          <li>⌘S để lưu · ⌘⇧I để chèn ảnh.</li>
        </ul>
      </section>
    </div>
  );

  return (
    <div className="min-h-screen bg-white">
      {demoMode && (
        <div className="border-b border-orange-200 bg-orange-50 px-4 py-2 text-center text-xs font-medium text-orange-800">
          Chế độ trải nghiệm trình soạn thảo — điền thông tin Supabase vào{" "}
          <code className="rounded bg-orange-100 px-1.5 py-0.5">.env.local</code> để đăng nhập Google, tải ảnh lên cloud & duyệt bài.
        </div>
      )}
      {/* ---------- top bar ---------- */}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/90 backdrop-blur">
        <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="font-display text-2xl font-extrabold tracking-tight">
            Vivu<span className="text-orange-600">.</span>
          </Link>
          <span className="h-5 w-px bg-stone-200" />
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-medium",
              status === "draft" && "bg-stone-100 text-stone-600",
              status === "pending" && "bg-amber-100 text-amber-700",
              status === "published" && "bg-emerald-100 text-emerald-700",
              status === "rejected" && "bg-red-100 text-red-700",
            )}
          >
            {STATUS_LABEL[status]}
          </span>
          <button
            type="button"
            onClick={() => save()}
            className={cn(
              "hidden items-center gap-1.5 text-xs sm:flex",
              saveState === "error" ? "text-red-600" : "text-stone-400 hover:text-stone-600",
            )}
            title="Lưu ngay (⌘S)"
          >
            {saveState === "saving" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : saveState === "error" ? (
              <RefreshCw className="h-3.5 w-3.5" />
            ) : saveState === "saved" ? (
              <Check className="h-3.5 w-3.5" />
            ) : null}
            {saveLabel}
          </button>
          {stats.uploading > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700">
              <Loader2 className="h-3 w-3 animate-spin" /> Đang tải {stats.uploading} ảnh
            </span>
          )}

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-stone-400 md:inline">
              {stats.words} từ · {Math.max(1, Math.round(stats.words / 220))} phút đọc
            </span>
            <button
              type="button"
              onClick={() => setTrayOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-stone-600 hover:bg-stone-100 lg:hidden"
            >
              <Images className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPreview((p) => !p);
                window.scrollTo({ top: 0 });
              }}
              className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-stone-700 hover:bg-stone-100"
            >
              {preview ? <PenLine className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              <span className="hidden sm:inline">{preview ? "Tiếp tục viết" : "Xem trước"}</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => submit(true)}
                disabled={submitting}
                className="hidden h-9 items-center gap-1.5 rounded-full border border-stone-300 px-4 text-sm font-medium text-stone-800 hover:border-stone-400 disabled:opacity-50 sm:flex"
              >
                <BadgeCheck className="h-4 w-4" /> Đăng ngay
              </button>
            )}
            <button
              type="button"
              onClick={() => submit(false)}
              disabled={submitting || status === "pending"}
              className={cn(
                "flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white shadow-sm transition disabled:opacity-50",
                ready ? "bg-stone-900 hover:bg-stone-800" : "bg-stone-400 hover:bg-stone-500",
              )}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {status === "pending" ? "Đang chờ duyệt" : status === "published" ? "Gửi duyệt lại" : "Gửi duyệt"}
            </button>
          </div>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = imageFiles(e.target.files);
          e.target.value = "";
          if (editor && files.length) insertGallery(editor, prepareFiles(files), { onError: onUploadError });
        }}
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = imageFiles(e.target.files)[0];
          e.target.value = "";
          if (f) setCoverFromFile(f);
        }}
      />

      {/* ---------- preview ---------- */}
      {preview && (
        <div className="bg-white">
          <div className="border-b border-amber-200 bg-amber-50 py-2 text-center text-xs font-medium text-amber-800">
            Chế độ xem trước – bài viết sẽ hiển thị như thế này sau khi được duyệt
          </div>
          <PostArticle
            post={{
              title,
              category,
              province: province || null,
              place_name: placeName || null,
              address: address || null,
              cover_url: coverUrl,
              content: (editor?.getJSON() as DocNode) ?? { type: "doc", content: [] },
              published_at: new Date().toISOString(),
              author,
            }}
          />
        </div>
      )}

      {/* ---------- writing surface ---------- */}
      <div className={cn("mx-auto flex max-w-[1240px] gap-10 px-4 sm:px-6", preview && "hidden")}>
        <main
          className="relative min-w-0 flex-1"
          onDragOver={(e) => {
            const types = e.dataTransfer.types;
            if (types.includes("Files") || types.includes(TRAY_MIME)) setDragOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false);
          }}
          onDrop={() => setDragOver(false)}
        >
          <div className="mx-auto max-w-[740px] pt-8">
            {status === "rejected" && initial?.reject_reason && (
              <div className="mb-6 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Bài viết bị từ chối</p>
                  <p className="mt-0.5">{initial.reject_reason}</p>
                  <p className="mt-1 text-red-600/80">Hãy chỉnh sửa và gửi duyệt lại.</p>
                </div>
              </div>
            )}

            {/* Cover */}
            {coverSrc ? (
              <div className="group relative overflow-hidden rounded-2xl bg-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverSrc} alt="" className={cn("aspect-[16/8] w-full object-cover", coverPreview && "opacity-60")} />
                {coverPreview && <Loader2 className="absolute inset-0 m-auto h-7 w-7 animate-spin text-white" />}
                <div className="absolute right-3 top-3 flex gap-2 opacity-0 transition group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-black/80"
                  >
                    Đổi ảnh bìa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCoverUrl(null);
                      markDirty();
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOver(false);
                  const f = imageFiles(e.dataTransfer.files)[0];
                  if (f) setCoverFromFile(f);
                }}
                className="flex aspect-[16/6] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-200 text-stone-400 transition hover:border-orange-300 hover:bg-orange-50/40 hover:text-orange-600"
              >
                <ImagePlus className="h-7 w-7" />
                <span className="text-sm font-medium">Thêm ảnh bìa</span>
                <span className="text-xs text-stone-400">Bấm hoặc kéo thả · nên dùng ảnh ngang</span>
              </button>
            )}

            {/* Category */}
            <div className="mt-8 flex gap-2">
              {(
                [
                  { v: "food", label: "Ăn uống", Icon: UtensilsCrossed },
                  { v: "travel", label: "Du lịch", Icon: Mountain },
                ] as const
              ).map(({ v, label, Icon }) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setCategory(v);
                    markDirty();
                  }}
                  className={cn(
                    "flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition",
                    category === v
                      ? "border-stone-900 bg-stone-900 text-white"
                      : "border-stone-200 text-stone-600 hover:border-stone-300",
                  )}
                >
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>

            {/* Title */}
            <textarea
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                markDirty();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  editor?.commands.focus("start");
                }
              }}
              rows={1}
              maxLength={200}
              placeholder="Tiêu đề bài review…"
              className="mt-5 w-full resize-none overflow-hidden bg-transparent font-display text-4xl font-bold leading-tight tracking-tight text-stone-900 outline-none [field-sizing:content] placeholder:text-stone-300 sm:text-[44px]"
            />

            {/* Place */}
            <div className="mt-5 grid gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200 sm:grid-cols-[1.3fr_1fr]">
              <label className="flex items-center gap-2.5 bg-white px-4 py-3">
                <MapPin className="h-4 w-4 shrink-0 text-orange-600" />
                <input
                  value={placeName}
                  onChange={(e) => {
                    setPlaceName(e.target.value);
                    markDirty();
                  }}
                  placeholder={category === "food" ? "Tên quán, ví dụ: Phở Thìn Lò Đúc" : "Tên địa điểm, ví dụ: Đèo Mã Pí Lèng"}
                  className="w-full bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-stone-400"
                />
              </label>
              <select
                value={province}
                onChange={(e) => {
                  setProvince(e.target.value);
                  markDirty();
                }}
                className={cn(
                  "bg-white px-4 py-3 text-[15px] outline-none",
                  province ? "text-stone-900" : "text-stone-400",
                )}
              >
                <option value="">Chọn tỉnh / thành phố</option>
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <input
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  markDirty();
                }}
                placeholder="Địa chỉ chi tiết (không bắt buộc)"
                className="bg-white px-4 py-3 text-sm outline-none placeholder:text-stone-400 sm:col-span-2"
              />
            </div>
          </div>

          {/* Toolbar */}
          <div className="sticky top-14 z-30 mx-auto mt-8 max-w-[740px]">
            <div className="rounded-xl border border-stone-200 bg-white/95 shadow-sm backdrop-blur">
              {editor && <EditorToolbar editor={editor} onPickImages={pickImages} />}
            </div>
          </div>

          <div className="relative mx-auto mt-6 max-w-[740px]">
            <EditorContent editor={editor} />
            {!editor && <div className="h-[50vh] animate-pulse rounded-xl bg-stone-50" />}
          </div>

          {dragOver && (
            <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
              <div className="flex items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-white shadow-2xl">
                <ImagePlus className="h-4 w-4" /> Thả để chèn ảnh tại vị trí con trỏ chuột
              </div>
            </div>
          )}
        </main>

        {/* Sidebar (desktop) */}
        <aside className="hidden w-[300px] shrink-0 lg:block">
          <div className="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto py-8">{sidebar}</div>
        </aside>
      </div>

      {/* Sidebar (mobile drawer) */}
      {trayOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setTrayOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-[88%] max-w-sm overflow-y-auto bg-white p-5 shadow-2xl">
            <button
              type="button"
              onClick={() => setTrayOpen(false)}
              className="mb-4 ml-auto flex h-8 w-8 items-center justify-center rounded-full hover:bg-stone-100"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2">
          <div
            className={cn(
              "rounded-full px-5 py-2.5 text-sm font-medium shadow-2xl",
              toast.tone === "error" ? "bg-red-600 text-white" : "bg-stone-900 text-white",
            )}
          >
            {toast.msg}
          </div>
        </div>
      )}

      {/* Done dialog */}
      {done && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-bold">
              {done === "published" ? "Đã đăng bài!" : "Đã gửi duyệt!"}
            </h2>
            <p className="mt-2 text-sm text-stone-500">
              {done === "published"
                ? "Bài viết đã hiển thị công khai trên Vivu."
                : "Cảm ơn bạn đã chia sẻ. Bài viết sẽ được hiển thị sau khi đội ngũ biên tập duyệt."}
            </p>
            <div className="mt-7 flex flex-col gap-2 sm:flex-row">
              <Link
                href="/me"
                className="flex-1 rounded-full border border-stone-300 py-2.5 text-sm font-medium hover:border-stone-400"
              >
                Bài viết của tôi
              </Link>
              <button
                type="button"
                onClick={() => {
                  postIdRef.current = null;
                  setTitle("");
                  setPlaceName("");
                  setAddress("");
                  setProvince("");
                  setCoverUrl(null);
                  setStatus("draft");
                  setDone(null);
                  editor?.commands.clearContent();
                  router.push("/write");
                }}
                className="flex-1 rounded-full bg-stone-900 py-2.5 text-sm font-semibold text-white hover:bg-stone-800"
              >
                Viết bài mới
              </button>
            </div>
            <button type="button" onClick={() => setDone(null)} className="mt-4 text-xs text-stone-400 hover:text-stone-600">
              Ở lại trang này
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
