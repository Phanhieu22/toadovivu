import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { getObject } from "@/lib/storage";

/** Thư mục cũ – chỉ dùng làm fallback cho ảnh tải lên trước khi chuyển sang MinIO */
const LEGACY_UPLOADS_ROOT = path.resolve(
  /*turbopackIgnore: true*/ process.cwd(),
  process.env.UPLOADS_DIR || "./data/uploads",
);

const EXT_TO_MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  if (!segments?.length || !segments.every((s) => SAFE_SEGMENT.test(s) && s !== ".." && s !== ".")) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const key = segments.join("/");
  const ext = path.extname(key).toLowerCase();
  const fallbackType = EXT_TO_MIME[ext] ?? "application/octet-stream";
  const cacheHeaders = { "Cache-Control": "public, max-age=31536000, immutable" };

  // 1) MinIO
  try {
    const obj = await getObject(key);
    if (obj) {
      const etag = obj.etag ? `"${obj.etag}"` : undefined;
      if (etag && request.headers.get("if-none-match") === etag) {
        obj.stream.destroy();
        return new NextResponse(null, { status: 304, headers: { ...cacheHeaders, ETag: etag } });
      }
      return new NextResponse(Readable.toWeb(obj.stream) as ReadableStream, {
        status: 200,
        headers: {
          ...cacheHeaders,
          "Content-Type": obj.contentType || fallbackType,
          "Content-Length": String(obj.size),
          ...(etag ? { ETag: etag } : {}),
        },
      });
    }
  } catch (err) {
    console.error("[uploads] MinIO getObject failed:", err);
  }

  // 2) Fallback: ổ đĩa cục bộ (ảnh cũ)
  const targetPath = path.resolve(/*turbopackIgnore: true*/ LEGACY_UPLOADS_ROOT, ...segments);
  if (!targetPath.startsWith(LEGACY_UPLOADS_ROOT + path.sep)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  try {
    const data = await fs.readFile(targetPath);
    return new NextResponse(data, {
      status: 200,
      headers: { ...cacheHeaders, "Content-Type": fallbackType },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
