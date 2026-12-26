import { NextResponse } from "next/server";
import { getMediaStorageUseCase } from "@/container/server";
import { MediaValidationError } from "@/core/domain/media";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  const { user } = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Bạn cần đăng nhập để tải ảnh lên." }, { status: 401 });
  }

  let payload: { contentType?: unknown; size?: unknown };
  try {
    payload = (await request.json()) as { contentType?: unknown; size?: unknown };
  } catch {
    return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ." }, { status: 400 });
  }

  const contentType = typeof payload.contentType === "string" ? payload.contentType : "";
  const size = typeof payload.size === "number" ? payload.size : Number(payload.size);

  try {
    const prepared = await getMediaStorageUseCase().prepareUpload({
      userId: user.id,
      contentType,
      size,
    });
    return NextResponse.json(prepared);
  } catch (err) {
    if (err instanceof MediaValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error("[upload/presign] prepareUpload failed:", err);
    return NextResponse.json(
      { error: "Không thể khởi tạo phiên tải ảnh lên kho lưu trữ." },
      { status: 502 },
    );
  }
}
