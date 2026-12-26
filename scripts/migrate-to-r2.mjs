// Di chuyển toàn bộ ảnh từ MinIO (nếu đang chạy) VÀ thư mục cục bộ UPLOADS_DIR (./data/uploads) lên Cloudflare R2.
//
// Cách chạy:
//   1) Chỉ đồng bộ object lên R2 (giữ nguyên DB, /api/uploads/... tự 301 sang R2 CDN):
//      npm run storage:migrate:r2
//
//   2) Đồng bộ object lên R2 VÀ viết lại URL /api/uploads/... trong bảng `posts` sang R2_PUBLIC_URL:
//      npm run storage:migrate:r2:rewrite-db
import fs from "node:fs/promises";
import path from "node:path";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Client as MinioClient } from "minio";
import pg from "pg";

const EXT_TO_MIME = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const CACHE_CONTROL = "public, max-age=31536000, immutable";
const rewriteDb = process.argv.includes("--rewrite-db");

const accountId = process.env.R2_ACCOUNT_ID?.trim();
const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
const r2Bucket =
  process.env.R2_BUCKET_NAME?.trim() || process.env.MINIO_BUCKET?.trim() || "vivu-uploads";
const jurisdiction = process.env.R2_JURISDICTION?.trim();
const publicBaseUrl = (
  process.env.R2_PUBLIC_URL?.trim() ||
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim() ||
  ""
).replace(/\/+$/, "");

if (!accountId || !accessKeyId || !secretAccessKey) {
  console.error(
    "❌ Thiếu cấu hình Cloudflare R2 trong .env (cần điền R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY).",
  );
  process.exit(1);
}

const endpoint = `https://${accountId}${jurisdiction ? `.${jurisdiction}` : ""}.r2.cloudflarestorage.com`;

const r2 = new S3Client({
  region: "auto",
  endpoint,
  credentials: { accessKeyId, secretAccessKey },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

async function existsOnR2(key) {
  try {
    await r2.send(new HeadObjectCommand({ Bucket: r2Bucket, Key: key }));
    return true;
  } catch (err) {
    if (err?.$metadata?.httpStatusCode === 404 || err?.name === "NotFound" || err?.name === "NoSuchKey") {
      return false;
    }
    throw err;
  }
}

async function uploadToR2(key, body, contentType) {
  await r2.send(
    new PutObjectCommand({
      Bucket: r2Bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: CACHE_CONTROL,
    }),
  );
}

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function* walkDir(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkDir(full);
    else if (entry.isFile()) yield full;
  }
}

let uploadedFromMinio = 0;
let uploadedFromDisk = 0;
let skipped = 0;
const seenKeys = new Set();

// 1) Đồng bộ từ MinIO (nếu kết nối được)
const minioBucket = process.env.MINIO_BUCKET?.trim() || "vivu-uploads";
const minio = new MinioClient({
  endPoint: process.env.MINIO_ENDPOINT?.trim() || "localhost",
  port: Number(process.env.MINIO_PORT || 9100),
  useSSL: process.env.MINIO_USE_SSL === "true",
  accessKey: process.env.MINIO_ACCESS_KEY?.trim() || "vivuadmin",
  secretKey: process.env.MINIO_SECRET_KEY?.trim() || "vivu-secret-change-me",
});

try {
  const bucketExists = await minio.bucketExists(minioBucket);
  if (bucketExists) {
    console.log(`📦 Đang quét object từ MinIO bucket "${minioBucket}"...`);
    const objectsStream = minio.listObjectsV2(minioBucket, "", true);
    for await (const obj of objectsStream) {
      if (!obj?.name) continue;
      const key = obj.name;
      seenKeys.add(key);

      const fallbackMime = EXT_TO_MIME[path.extname(key).toLowerCase()];
      if (await existsOnR2(key)) {
        skipped++;
        continue;
      }

      const stat = await minio.statObject(minioBucket, key);
      const stream = await minio.getObject(minioBucket, key);
      const buf = await streamToBuffer(stream);
      const contentType =
        stat.metaData?.["content-type"] || fallbackMime || "application/octet-stream";

      await uploadToR2(key, buf, contentType);
      uploadedFromMinio++;
      console.log(`↑ [MinIO -> R2] ${key}`);
    }
  }
} catch (err) {
  console.warn(
    `⚠️ Không kết nối được MinIO (${err?.code || err?.message}) — bỏ qua bước đọc từ MinIO, chuyển sang quét ổ đĩa cục bộ.`,
  );
}

// 2) Đồng bộ từ thư mục cục bộ UPLOADS_DIR (./data/uploads)
const localRoot = path.resolve(process.cwd(), process.env.UPLOADS_DIR || "./data/uploads");
try {
  for await (const file of walkDir(localRoot)) {
    const key = path.relative(localRoot, file).split(path.sep).join("/");
    if (seenKeys.has(key)) continue;

    const contentType = EXT_TO_MIME[path.extname(file).toLowerCase()];
    if (!contentType) continue;

    if (await existsOnR2(key)) {
      skipped++;
      continue;
    }

    const buf = await fs.readFile(file);
    await uploadToR2(key, buf, contentType);
    uploadedFromDisk++;
    console.log(`↑ [Disk -> R2] ${key}`);
  }
} catch (err) {
  if (err?.code !== "ENOENT") throw err;
}

console.log(
  `✅ Đồng bộ R2 hoàn tất (bucket "${r2Bucket}"): +${uploadedFromMinio} từ MinIO, +${uploadedFromDisk} từ ổ đĩa, ${skipped} đã tồn tại sẵn.`,
);

// 3) Tuỳ chọn: Viết lại đường dẫn /api/uploads/<key> sang <R2_PUBLIC_URL>/<key> trong PostgreSQL
if (rewriteDb) {
  if (!publicBaseUrl) {
    console.error(
      "❌ Bạn truyền cờ --rewrite-db nhưng chưa điền R2_PUBLIC_URL (ví dụ https://cdn.vivu.vn) trong .env.",
    );
    process.exit(1);
  }

  const dbConfig = process.env.DATABASE_URL?.trim()
    ? {
        connectionString: process.env.DATABASE_URL.trim(),
        ssl: process.env.POSTGRES_SSL === "true" ? { rejectUnauthorized: false } : undefined,
      }
    : {
        host: process.env.POSTGRES_HOST?.trim(),
        port: Number(process.env.POSTGRES_PORT || 5432),
        user: process.env.POSTGRES_USER || "postgres",
        password: process.env.POSTGRES_PASSWORD || "",
        database: process.env.POSTGRES_DB?.trim(),
        ssl: process.env.POSTGRES_SSL === "true" ? { rejectUnauthorized: false } : undefined,
      };

  const pool = new pg.Pool(dbConfig);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `SELECT id, cover_url, content
       FROM posts
       WHERE cover_url LIKE '/api/uploads/%'
          OR content::text LIKE '%/api/uploads/%'`,
    );

    let updatedPosts = 0;
    for (const row of rows) {
      const nextCover =
        typeof row.cover_url === "string" && row.cover_url.startsWith("/api/uploads/")
          ? `${publicBaseUrl}/${row.cover_url.slice("/api/uploads/".length)}`
          : row.cover_url;

      const rawJson = JSON.stringify(row.content);
      const nextJson = rawJson.replaceAll('"/api/uploads/', `"${publicBaseUrl}/`);

      if (nextCover !== row.cover_url || nextJson !== rawJson) {
        await client.query(
          "UPDATE posts SET cover_url = $1, content = $2::jsonb WHERE id = $3",
          [nextCover, nextJson, row.id],
        );
        updatedPosts++;
      }
    }

    await client.query("COMMIT");
    console.log(`✅ Đã cập nhật URL ảnh sang "${publicBaseUrl}" cho ${updatedPosts} bài viết trong PostgreSQL.`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}
