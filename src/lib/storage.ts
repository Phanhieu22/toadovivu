import "server-only";
import { Client } from "minio";
import type { Readable } from "node:stream";

/** Cấu hình MinIO đọc từ biến môi trường */
const endPoint = process.env.MINIO_ENDPOINT || "localhost";
const port = Number(process.env.MINIO_PORT || 9100);
const useSSL = process.env.MINIO_USE_SSL === "true";
const accessKey = process.env.MINIO_ACCESS_KEY || "vivuadmin";
const secretKey = process.env.MINIO_SECRET_KEY || "vivu-secret-change-me";

export const BUCKET = process.env.MINIO_BUCKET || "vivu-uploads";

const globalForMinio = globalThis as unknown as { __minio?: Client; __minioBucketReady?: Promise<void> };

export const minio =
  globalForMinio.__minio ?? new Client({ endPoint, port, useSSL, accessKey, secretKey });

if (process.env.NODE_ENV !== "production") globalForMinio.__minio = minio;

/** Đảm bảo bucket tồn tại (chỉ kiểm tra 1 lần mỗi process) */
function ensureBucket(): Promise<void> {
  if (!globalForMinio.__minioBucketReady) {
    globalForMinio.__minioBucketReady = (async () => {
      const exists = await minio.bucketExists(BUCKET);
      if (!exists) await minio.makeBucket(BUCKET);
    })().catch((err) => {
      globalForMinio.__minioBucketReady = undefined;
      throw err;
    });
  }
  return globalForMinio.__minioBucketReady;
}

export async function putObject(key: string, data: Buffer, contentType: string) {
  await ensureBucket();
  await minio.putObject(BUCKET, key, data, data.length, {
    "Content-Type": contentType,
    "Cache-Control": "public, max-age=31536000, immutable",
  });
}

export interface StoredObject {
  stream: Readable;
  size: number;
  contentType?: string;
  etag?: string;
}

/** Trả về null nếu object không tồn tại */
export async function getObject(key: string): Promise<StoredObject | null> {
  try {
    const stat = await minio.statObject(BUCKET, key);
    const stream = await minio.getObject(BUCKET, key);
    return {
      stream,
      size: stat.size,
      contentType: stat.metaData?.["content-type"],
      etag: stat.etag,
    };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "NotFound" || code === "NoSuchKey" || code === "NoSuchBucket") return null;
    throw err;
  }
}

export async function deleteObject(key: string) {
  await minio.removeObject(BUCKET, key);
}
