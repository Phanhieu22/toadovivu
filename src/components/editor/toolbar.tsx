"use client";

import { useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";

function Btn({
  active,
  disabled,
  onClick,
  title,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 disabled:pointer-events-none disabled:opacity-30",
        active && "bg-stone-900 text-white hover:bg-stone-800 hover:text-white",
      )}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="mx-1 h-6 w-px shrink-0 bg-stone-200" />;

export function EditorToolbar({ editor, onPickImages }: { editor: Editor; onPickImages: () => void }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState("");

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      p: e.isActive("paragraph"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const ic = "h-[18px] w-[18px]";

  const applyLink = () => {
    const url = href.trim();
    if (!url) editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: /^https?:\/\//.test(url) ? url : `https://${url}` })
        .run();
    setLinkOpen(false);
  };

  return (
    <div className="relative">
    <div className="flex items-center gap-0.5 overflow-x-auto px-2 py-1.5 [scrollbar-width:none]">
      <Btn title="Hoàn tác (⌘Z)" disabled={!s.canUndo} onClick={() => editor.chain().focus().undo().run()}>
        <Undo2 className={ic} />
      </Btn>
      <Btn title="Làm lại (⌘⇧Z)" disabled={!s.canRedo} onClick={() => editor.chain().focus().redo().run()}>
        <Redo2 className={ic} />
      </Btn>
      <Sep />
      <Btn title="Đoạn văn" active={s.p} onClick={() => editor.chain().focus().setParagraph().run()}>
        <Pilcrow className={ic} />
      </Btn>
      <Btn title="Tiêu đề lớn" active={s.h2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        <Heading2 className={ic} />
      </Btn>
      <Btn title="Tiêu đề nhỏ" active={s.h3} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
        <Heading3 className={ic} />
      </Btn>
      <Sep />
      <Btn title="Đậm (⌘B)" active={s.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold className={ic} />
      </Btn>
      <Btn title="Nghiêng (⌘I)" active={s.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic className={ic} />
      </Btn>
      <Btn title="Gạch chân (⌘U)" active={s.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <Underline className={ic} />
      </Btn>
      <Btn title="Gạch ngang" active={s.strike} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough className={ic} />
      </Btn>
      <Sep />
      <Btn title="Danh sách" active={s.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List className={ic} />
      </Btn>
      <Btn title="Danh sách số" active={s.ordered} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered className={ic} />
      </Btn>
      <Btn title="Trích dẫn" active={s.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        <Quote className={ic} />
      </Btn>
      <Btn title="Đường phân cách" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
        <Minus className={ic} />
      </Btn>
      <Btn
        title="Chèn liên kết"
        active={s.link}
        onClick={() => {
          setHref((editor.getAttributes("link").href as string) ?? "");
          setLinkOpen((v) => !v);
        }}
      >
        <Link2 className={ic} />
      </Btn>
      <Sep />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onPickImages}
        className="ml-0.5 flex h-9 shrink-0 items-center gap-2 rounded-lg bg-orange-600 px-3 text-sm font-medium text-white shadow-sm transition hover:bg-orange-700"
        title="Chèn ảnh (⌘⇧I) – hoặc kéo thả / dán ảnh trực tiếp"
      >
        <ImagePlus className="h-[18px] w-[18px]" />
        Chèn ảnh
      </button>
    </div>

      {linkOpen && (
        <div className="absolute left-1/2 top-full z-50 mt-1 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-stone-200 bg-white p-2 shadow-xl">
          <input
            autoFocus
            value={href}
            onChange={(e) => setHref(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
              if (e.key === "Escape") setLinkOpen(false);
            }}
            placeholder="Dán đường dẫn, ví dụ google.com/maps/…"
            className="w-72 rounded-lg border border-stone-200 px-3 py-1.5 text-sm outline-none focus:border-stone-400"
          />
          <button
            type="button"
            onClick={applyLink}
            className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-white"
          >
            Áp dụng
          </button>
        </div>
      )}
    </div>
  );
}
