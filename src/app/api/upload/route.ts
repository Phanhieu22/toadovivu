import { NextResponse } from "next/server";
import { getMediaStorageUseCase } from "@/container/server";
import { MediaValidationError } from "@/core/domain/media";
import { getCurrentUser } from "@/lib/auth";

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

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const uploaded = await getMediaStorageUseCase().uploadDirect({
      userId: user.id,
      data: buffer,
      contentType: file.type,
      size: file.size,
    });

    return NextResponse.json({
      url: uploaded.url,
      key: uploaded.key,
    });
  } catch (err) {
    if (err instanceof MediaValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error("[upload] uploadDirect failed:", err);
    return NextResponse.json(
      { error: "Không thể lưu ảnh lên kho lưu trữ. Vui lòng thử lại." },
      { status: 502 },
    );
  }
}
