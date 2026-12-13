import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const samplePath = path.resolve(__dirname, "../src/lib/sample-posts.json");

function getPostgresConfig() {
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    return {
      connectionString: url,
      ssl: process.env.POSTGRES_SSL === "true" ? { rejectUnauthorized: false } : undefined,
    };
  }
  const host = process.env.POSTGRES_HOST?.trim();
  const database = process.env.POSTGRES_DB?.trim();
  if (host && database) {
    return {
      host,
      port: Number(process.env.POSTGRES_PORT || 5432),
      user: process.env.POSTGRES_USER || "postgres",
      password: process.env.POSTGRES_PASSWORD || "",
      database,
      ssl: process.env.POSTGRES_SSL === "true" ? { rejectUnauthorized: false } : undefined,
    };
  }
  throw new Error(
    "Chưa cấu hình kết nối PostgreSQL trong file .env (DATABASE_URL hoặc POSTGRES_HOST/POSTGRES_DB).",
  );
}

async function main() {
  const posts = JSON.parse(fs.readFileSync(samplePath, "utf8"));
  const pool = new Pool(getPostgresConfig());
  const reset = process.argv.includes("--reset");

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id          TEXT PRIMARY KEY,
        google_id   TEXT UNIQUE,
        email       TEXT UNIQUE NOT NULL,
        full_name   TEXT,
        avatar_url  TEXT,
        role        TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'admin')),
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS posts (
        id             TEXT PRIMARY KEY,
        author_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title          TEXT NOT NULL DEFAULT '',
        slug           TEXT NOT NULL UNIQUE,
        excerpt        TEXT,
        cover_url      TEXT,
        category       TEXT NOT NULL DEFAULT 'food' CHECK (category IN ('food', 'travel')),
        province       TEXT,
        place_name     TEXT,
        address        TEXT,
        content        JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}'::jsonb,
        status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'published', 'rejected')),
        reject_reason  TEXT,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        submitted_at   TIMESTAMPTZ,
        published_at   TIMESTAMPTZ
      );
    `);

    if (reset) {
      const ids = posts.map((p) => p.id);
      const del = await pool.query("DELETE FROM posts WHERE id = ANY($1::text[])", [ids]);
      console.log(`Đã xoá ${del.rowCount} bài mẫu cũ để tạo lại mới (--reset).`);
    }

    let insertedCount = 0;
    let skippedCount = 0;

    for (const p of posts) {
      const email = (p.author_email ?? `${p.author_id}@vivu.local`).trim().toLowerCase();
      const existingUser = await pool.query(
        "SELECT id FROM users WHERE email = $1 OR id = $2 LIMIT 1",
        [email, p.author_id],
      );
      let authorId = existingUser.rows[0]?.id;

      if (!authorId) {
        const insertedUser = await pool.query(
          `INSERT INTO users (id, email, full_name, avatar_url, role, created_at)
           VALUES ($1, $2, $3, $4, 'client', $5)
           RETURNING id`,
          [
            p.author_id,
            email,
            p.author?.full_name ?? "Tác giả Vivu",
            p.author?.avatar_url ?? null,
            p.created_at,
          ],
        );
        authorId = insertedUser.rows[0].id;
      }

      const res = await pool.query(
        `INSERT INTO posts (
           id, author_id, title, slug, excerpt, cover_url, category,
           province, place_name, address, content, status, reject_reason,
           created_at, updated_at, submitted_at, published_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16,$17)
         ON CONFLICT DO NOTHING`,
        [
          p.id,
          authorId,
          p.title,
          p.slug,
          p.excerpt,
          p.cover_url,
          p.category,
          p.province,
          p.place_name,
          p.address,
          JSON.stringify(p.content),
          p.status,
          p.reject_reason ?? null,
          p.created_at,
          p.updated_at,
          p.submitted_at,
          p.published_at,
        ],
      );

      if (res.rowCount && res.rowCount > 0) {
        insertedCount++;
      } else {
        skippedCount++;
      }
    }

    const summary = await pool.query(
      "SELECT status, COUNT(*)::int AS count FROM posts GROUP BY status ORDER BY status",
    );
    console.log(
      `Hoàn tất nạp dữ liệu mẫu: thêm mới ${insertedCount} bài, giữ nguyên ${skippedCount} bài đã có.`,
    );
    console.table(summary.rows);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Lỗi khi nạp bài mẫu:", err.message || err);
  process.exit(1);
});
