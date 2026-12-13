// Đẩy toàn bộ ảnh cũ trong UPLOADS_DIR (mặc định ./data/uploads) lên MinIO.
// Giữ nguyên key "<userId>/<filename>" nên URL /api/uploads/... trong bài viết không đổi.
// Chạy: npm run storage:migrate
import fs from "node:fs/promises";
import path from "node:path";
import { Client } from "minio";

const EXT_TO_MIME = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const root = path.resolve(process.cwd(), process.env.UPLOADS_DIR || "./data/uploads");
const bucket = process.env.MINIO_BUCKET || "vivu-uploads";
const client = new Client({
  endPoint: process.env.MINIO_ENDPOINT || "localhost",
  port: Number(process.env.MINIO_PORT || 9100),
  useSSL: process.env.MINIO_USE_SSL === "true",
  accessKey: process.env.MINIO_ACCESS_KEY || "vivuadmin",
  secretKey: process.env.MINIO_SECRET_KEY || "vivu-secret-change-me",
});

async function* walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

if (!(await client.bucketExists(bucket))) await client.makeBucket(bucket);

let uploaded = 0;
let skipped = 0;
try {
  for await (const file of walk(root)) {
    const key = path.relative(root, file).split(path.sep).join("/");
    const type = EXT_TO_MIME[path.extname(file).toLowerCase()];
    if (!type) continue;
    try {
      await client.statObject(bucket, key);
      skipped++;
      continue;
    } catch {
      /* chưa có -> upload */
    }
    const data = await fs.readFile(file);
    await client.putObject(bucket, key, data, data.length, {
      "Content-Type": type,
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    uploaded++;
    console.log("↑", key);
  }
} catch (err) {
  if (err.code !== "ENOENT") throw err;
  console.log("Không tìm thấy thư mục", root);
}

console.log(`Xong: ${uploaded} ảnh đã tải lên, ${skipped} ảnh đã có sẵn trên bucket "${bucket}".`);
