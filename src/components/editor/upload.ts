"use client";

export interface UploadResult {
  url: string;
  width: number;
  height: number;
}

interface PresignResponse {
  mode?: "presigned" | "proxy";
  ticket?: {
    uploadUrl: string;
    method: "PUT";
    headers: Record<string, string>;
    publicUrl: string;
  };
  error?: string;
}

const MAX_SIDE = 2400;
const QUALITY = 0.86;

/** Thu nhỏ ảnh về tối đa 2400px & chuyển sang WebP để tải nhanh mà vẫn sắc nét */
async function compress(file: File): Promise<{ blob: Blob; width: number; height: number; ext: string }> {
  if (file.type === "image/gif") {
    const dims = await readDims(file);
    return { blob: file, ...dims, ext: "gif" };
  }
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", QUALITY));
    if (!blob) throw new Error("toBlob failed");
    return { blob, width, height, ext: "webp" };
  } catch {
    const dims = await readDims(file);
    return { blob: file, ...dims, ext: file.name.split(".").pop() || "jpg" };
  }
}

function readDims(file: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = url;
  });
}

async function uploadViaProxyEndpoint(blob: Blob, ext: string, contentType: string): Promise<string> {
  const formData = new FormData();
  formData.append("file", new File([blob], `photo.${ext}`, { type: contentType }));

  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || "Không thể tải ảnh lên server.");
  }
  return data.url;
}

export function createUploader() {
  // Ghi nhớ trong phiên soạn thảo nếu backend đang ở chế độ proxy (ví dụ MinIO local) để tránh gọi thừa /presign
  let preferProxyMode = false;

  return async function upload(file: File): Promise<UploadResult> {
    const { blob, width, height, ext } = await compress(file);
    const contentType = blob.type || file.type;

    if (!preferProxyMode) {
      const presignRes = await fetch("/api/upload/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType, size: blob.size }),
      });

      const presignData = (await presignRes.json()) as PresignResponse;
      if (!presignRes.ok) {
        throw new Error(presignData.error || "Không thể khởi tạo tải ảnh lên.");
      }

      if (presignData.mode === "proxy") {
        preferProxyMode = true;
      } else if (presignData.mode === "presigned" && presignData.ticket) {
        try {
          const putRes = await fetch(presignData.ticket.uploadUrl, {
            method: presignData.ticket.method,
            headers: presignData.ticket.headers,
            body: blob,
          });
          if (putRes.ok) {
            return { url: presignData.ticket.publicUrl, width, height };
          }
          console.warn(
            `[upload] Direct presigned PUT returned ${putRes.status}; falling back to /api/upload proxy.`,
          );
        } catch (err) {
          console.warn(
            "[upload] Direct presigned PUT failed (check R2 Bucket CORS rules); falling back to /api/upload proxy.",
            err,
          );
        }
      }
    }

    const url = await uploadViaProxyEndpoint(blob, ext, contentType);
    return { url, width, height };
  };
}

export type Uploader = ReturnType<typeof createUploader>;

export function imageFiles(list: FileList | File[] | null | undefined): File[] {
  if (!list) return [];
  return Array.from(list).filter((f) => f.type.startsWith("image/"));
}
