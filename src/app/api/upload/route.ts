import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

const UPLOADS_ROOT = path.resolve(
  /*turbopackIgnore: true*/ process.cwd(),
  process.env.UPLOADS_DIR || "./data/uploads",
);
const MAX_BYTES = 12 * 1024 * 1024; // 12 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/avif": "avif",
};

export async function POST(request: Request) {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Bạn cần đăng nhập để tải ảnh lên." }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Không tìm thấy file ảnh." }, { status: 400 });
  }

  const ext = MIME_TO_EXT[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Định dạng ảnh không hỗ trợ (chỉ nhận WebP, JPG, PNG, GIF, AVIF)." },
      { status: 400 },
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Ảnh vượt quá giới hạn 12MB." }, { status: 413 });
  }

  const safeUserFolder = user.id.replace(/[^a-zA-Z0-9_-]/g, "");
  const filename = `${Date.now()}-${crypto.randomBytes(5).toString("hex")}.${ext}`;
  const userDir = path.join(/*turbopackIgnore: true*/ UPLOADS_ROOT, safeUserFolder);

  await fs.mkdir(userDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(userDir, filename), buffer);

  return NextResponse.json({
    url: `/api/uploads/${safeUserFolder}/${filename}`,
  });
}
