import { Fragment, type ReactNode } from "react";
import type { DocNode, GalleryImage, GalleryLayout } from "@/lib/types";
import { GalleryView } from "@/components/gallery/gallery-view";

/**
 * Render Tiptap JSON -> React an toàn (không dùng dangerouslySetInnerHTML).
 * Dùng chung cho trang bài viết và chế độ xem trước trong trình soạn thảo.
 */
export function PostContent({ doc }: { doc: DocNode }) {
  return <div className="vivu-prose">{renderChildren(doc.content)}</div>;
}

function renderChildren(nodes?: DocNode[]): ReactNode {
  return nodes?.map((n, i) => <Fragment key={i}>{renderNode(n)}</Fragment>);
}

function safeHref(href: unknown) {
  if (typeof href !== "string") return undefined;
  return /^(https?:|mailto:|\/)/i.test(href) ? href : undefined;
}

function renderText(node: DocNode): ReactNode {
  let out: ReactNode = node.text;
  for (const mark of node.marks ?? []) {
    switch (mark.type) {
      case "bold":
        out = <strong>{out}</strong>;
        break;
      case "italic":
        out = <em>{out}</em>;
        break;
      case "underline":
        out = <u>{out}</u>;
        break;
      case "strike":
        out = <s>{out}</s>;
        break;
      case "code":
        out = <code>{out}</code>;
        break;
      case "link":
        out = (
          <a href={safeHref(mark.attrs?.href)} target="_blank" rel="noopener noreferrer nofollow">
            {out}
          </a>
        );
        break;
    }
  }
  return out;
}

function renderNode(node: DocNode): ReactNode {
  switch (node.type) {
    case "text":
      return renderText(node);
    case "paragraph":
      return <p>{renderChildren(node.content)}</p>;
    case "heading": {
      const level = Number(node.attrs?.level ?? 2);
      return level <= 2 ? <h2>{renderChildren(node.content)}</h2> : <h3>{renderChildren(node.content)}</h3>;
    }
    case "bulletList":
      return <ul>{renderChildren(node.content)}</ul>;
    case "orderedList":
      return <ol>{renderChildren(node.content)}</ol>;
    case "listItem":
      return <li>{renderChildren(node.content)}</li>;
    case "blockquote":
      return <blockquote>{renderChildren(node.content)}</blockquote>;
    case "horizontalRule":
      return <hr />;
    case "hardBreak":
      return <br />;
    case "codeBlock":
      return (
        <pre>
          <code>{renderChildren(node.content)}</code>
        </pre>
      );
    case "gallery": {
      const images = ((node.attrs?.images as GalleryImage[]) ?? []).filter(
        (i) => typeof i.src === "string" && /^(https?:|blob:|\/)/i.test(i.src),
      );
      return (
        <GalleryView
          layout={(node.attrs?.layout as GalleryLayout) ?? "single"}
          images={images}
          caption={(node.attrs?.caption as string) ?? ""}
        />
      );
    }
    default:
      return renderChildren(node.content);
  }
}
