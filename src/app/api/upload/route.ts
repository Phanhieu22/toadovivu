import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { putObject } from "@/lib/storage";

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
  const key = `${safeUserFolder}/${filename}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    await putObject(key, buffer, file.type === "image/jpg" ? "image/jpeg" : file.type);
  } catch (err) {
    console.error("[upload] MinIO putObject failed:", err);
    return NextResponse.json(
      { error: "Không thể lưu ảnh lên kho lưu trữ. Vui lòng thử lại." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    url: `/api/uploads/${safeUserFolder}/${filename}`,
  });
}
