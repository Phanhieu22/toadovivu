import "server-only";
import { getObjectStorage } from "@/container/server";
import type { StoredObjectStream } from "@/core/ports/object-storage.port";

export type StoredObject = StoredObjectStream;

/**
 * Facade tương thích ngược uỷ quyền toàn bộ thao tác lưu trữ qua Hexagonal ObjectStoragePort
 * (Cloudflare R2 / MinIO / S3-compatible).
 */
export async function putObject(key: string, data: Buffer, contentType: string) {
  return getObjectStorage().putObject({
    key,
    body: data,
    contentType,
  });
}

export async function getObject(key: string): Promise<StoredObject | null> {
  return getObjectStorage().getObject(key);
}

export async function deleteObject(key: string) {
  return getObjectStorage().deleteObject(key);
}
