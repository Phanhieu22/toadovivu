import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const UPLOADS_ROOT = path.resolve(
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

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  if (!segments?.length) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const targetPath = path.resolve(/*turbopackIgnore: true*/ UPLOADS_ROOT, ...segments);
  if (!targetPath.startsWith(UPLOADS_ROOT + path.sep)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  try {
    const data = await fs.readFile(targetPath);
    const ext = path.extname(targetPath).toLowerCase();
    const contentType = EXT_TO_MIME[ext] ?? "application/octet-stream";

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
