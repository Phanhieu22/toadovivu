import "server-only";
import crypto from "node:crypto";
import { Pool, type PoolConfig } from "pg";
import { SAMPLE_POSTS } from "./sample-posts";
import type { Category, DocNode, Post, PostStatus, Profile, Role } from "./types";

// =============================================================
// KẾT NỐI POSTGRESQL (cấu hình trong file .env)
//   Cách 1: DATABASE_URL=postgresql://postgres:password@localhost:5432/vivu
//   Cách 2: POSTGRES_HOST, POSTGRES_PORT, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB
// =============================================================

function getPostgresConfig(): PoolConfig {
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
    "Chưa cấu hình kết nối PostgreSQL trong file .env. Hãy điền DATABASE_URL (hoặc POSTGRES_HOST, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB).",
  );
}

declare global {
  var __vivuPgPool: Pool | undefined;
  var __vivuPgInit: Promise<void> | undefined;
}

function formatPgError(err: unknown, cfg: PoolConfig): Error {
  const e = err as { code?: string; message?: string; errors?: { code?: string; message?: string }[] };
  const subCode = e?.code || e?.errors?.[0]?.code;
  const target = cfg.connectionString
    ? "DATABASE_URL"
    : `${cfg.host ?? "localhost"}:${cfg.port ?? 5432} (DB: ${cfg.database})`;

  if (subCode === "ECONNREFUSED") {
    return new Error(
      `Không thể kết nối tới PostgreSQL tại ${target} (ECONNREFUSED). Hãy bật PostgreSQL Server của bạn lên (hoặc chạy "docker compose up -d") và kiểm tra lại cổng kết nối trong file .env.`,
    );
  }
  if (subCode === "28P01" || subCode === "28000") {
    return new Error(
      `Sai tài khoản hoặc mật khẩu PostgreSQL (${target}). Hãy điền đúng POSTGRES_USER và POSTGRES_PASSWORD (hoặc DATABASE_URL) trong file .env.`,
    );
  }
  if (subCode === "3D000") {
    return new Error(
      `Database "${cfg.database ?? "vivu"}" chưa tồn tại trong PostgreSQL. Hãy chạy lệnh SQL: CREATE DATABASE ${cfg.database ?? "vivu"};`,
    );
  }
  const detail = e?.message || e?.errors?.map((x) => x.message).join("; ") || String(err);
  return new Error(`Lỗi kết nối PostgreSQL (${target}): ${detail}`);
}

async function ensureDatabaseExists(cfg: PoolConfig) {
  if (cfg.connectionString || !cfg.database) return;
  const safeDb = cfg.database.replace(/[^a-zA-Z0-9_]/g, "");
  if (!safeDb || safeDb !== cfg.database) return;
  const adminPool = new Pool({ ...cfg, database: "postgres" });
  try {
    await adminPool.query(`CREATE DATABASE "${safeDb}"`);
  } catch {
    // Bỏ qua nếu đã tồn tại hoặc user không có quyền CREATEDB
  } finally {
    await adminPool.end().catch(() => {});
  }
}

export async function getPool(): Promise<Pool> {
  const cfg = getPostgresConfig();

  if (!globalThis.__vivuPgPool) {
    globalThis.__vivuPgPool = new Pool(cfg);
  }
  const pool = globalThis.__vivuPgPool;

  if (!globalThis.__vivuPgInit) {
    globalThis.__vivuPgInit = (async () => {
      try {
        await pool.query("SELECT 1");
      } catch (firstErr) {
        const code = (firstErr as { code?: string })?.code;
        if (code === "3D000") {
          await ensureDatabaseExists(cfg);
        } else {
          throw firstErr;
        }
      }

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

        CREATE INDEX IF NOT EXISTS posts_status_published_idx ON posts (status, published_at DESC);
        CREATE INDEX IF NOT EXISTS posts_author_idx ON posts (author_id, updated_at DESC);
      `);

      // Seed bài mẫu lần đầu nếu bảng posts đang trống
      const { rows } = await pool.query<{ cnt: string }>("SELECT COUNT(*) AS cnt FROM posts");
      if (Number(rows[0]?.cnt ?? 0) === 0) {
        for (const p of SAMPLE_POSTS) {
          const email = (p.author_email ?? `${p.author_id}@vivu.local`).trim().toLowerCase();
          const existingUser = await pool.query<{ id: string }>(
            "SELECT id FROM users WHERE email = $1 OR id = $2 LIMIT 1",
            [email, p.author_id],
          );
          let authorId = existingUser.rows[0]?.id;
          if (!authorId) {
            const insertedUser = await pool.query<{ id: string }>(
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

          await pool.query(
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
        }
      }
    })().catch(async (err) => {
      globalThis.__vivuPgInit = undefined;
      globalThis.__vivuPgPool = undefined;
      await pool.end().catch(() => {});
      throw formatPgError(err, cfg);
    });
  }

  await globalThis.__vivuPgInit;
  return pool;
}

// ---------- Mapping helpers ----------

interface RawPostRow {
  id: string;
  author_id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_url: string | null;
  category: Category;
  province: string | null;
  place_name: string | null;
  address: string | null;
  content: string | DocNode;
  status: PostStatus;
  reject_reason: string | null;
  created_at: string | Date;
  updated_at: string | Date;
  submitted_at: string | Date | null;
  published_at: string | Date | null;
  author_full_name?: string | null;
  author_avatar_url?: string | null;
}

function toIso(val: string | Date | null | undefined): string | null {
  if (!val) return null;
  return val instanceof Date ? val.toISOString() : String(val);
}

function mapPost(row: RawPostRow): Post {
  let content: DocNode = { type: "doc", content: [] };
  if (typeof row.content === "string") {
    try {
      content = JSON.parse(row.content) as DocNode;
    } catch {
      // fallback
    }
  } else if (row.content && typeof row.content === "object") {
    content = row.content;
  }

  return {
    id: row.id,
    author_id: row.author_id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    cover_url: row.cover_url,
    category: row.category,
    province: row.province,
    place_name: row.place_name,
    address: row.address,
    content,
    status: row.status,
    reject_reason: row.reject_reason,
    created_at: toIso(row.created_at) ?? new Date().toISOString(),
    updated_at: toIso(row.updated_at) ?? new Date().toISOString(),
    submitted_at: toIso(row.submitted_at),
    published_at: toIso(row.published_at),
    author:
      row.author_full_name !== undefined || row.author_avatar_url !== undefined
        ? {
            full_name: row.author_full_name ?? null,
            avatar_url: row.author_avatar_url ?? null,
          }
        : null,
  };
}

// ---------- Users ----------

function configuredAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export async function upsertUser(input: {
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  google_id?: string | null;
  forceRole?: Role;
}): Promise<Profile> {
  const pool = await getPool();
  const email = input.email.trim().toLowerCase();
  const admins = configuredAdminEmails();

  const existingRes = await pool.query<Profile>(
    "SELECT id, email, full_name, avatar_url, role FROM users WHERE email = $1",
    [email],
  );
  const existing = existingRes.rows[0];

  if (existing) {
    const nextRole: Role =
      input.forceRole ?? (admins.includes(email) ? "admin" : existing.role);
    const updated = await pool.query<Profile>(
      `UPDATE users
       SET full_name  = COALESCE($1, full_name),
           avatar_url = COALESCE($2, avatar_url),
           google_id  = COALESCE($3, google_id),
           role       = $4
       WHERE id = $5
       RETURNING id, email, full_name, avatar_url, role`,
      [input.full_name, input.avatar_url, input.google_id ?? null, nextRole, existing.id],
    );
    return updated.rows[0];
  }

  let role: Role = "client";
  if (input.forceRole) {
    role = input.forceRole;
  } else if (admins.length > 0) {
    role = admins.includes(email) ? "admin" : "client";
  } else {
    const cntRes = await pool.query<{ cnt: string }>(
      "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'",
    );
    if (Number(cntRes.rows[0]?.cnt ?? 0) === 0) role = "admin";
  }

  const id = crypto.randomUUID();
  const inserted = await pool.query<Profile>(
    `INSERT INTO users (id, google_id, email, full_name, avatar_url, role)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, email, full_name, avatar_url, role`,
    [id, input.google_id ?? null, email, input.full_name, input.avatar_url, role],
  );
  return inserted.rows[0];
}

export async function getUserById(id: string): Promise<Profile | null> {
  const pool = await getPool();
  const { rows } = await pool.query<Profile>(
    "SELECT id, email, full_name, avatar_url, role FROM users WHERE id = $1",
    [id],
  );
  return rows[0] ?? null;
}

// ---------- Posts ----------

const POST_SELECT = `
  SELECT p.*,
         u.full_name  AS author_full_name,
         u.avatar_url AS author_avatar_url
  FROM posts p
  LEFT JOIN users u ON u.id = p.author_id
`;

export async function listPublishedPosts(filters: {
  category?: Category;
  province?: string;
  query?: string;
  excludeId?: string;
  limit?: number;
} = {}): Promise<Post[]> {
  const pool = await getPool();
  const where: string[] = ["p.status = 'published'"];
  const params: unknown[] = [];

  if (filters.category) {
    params.push(filters.category);
    where.push(`p.category = $${params.length}`);
  }
  if (filters.province) {
    params.push(filters.province);
    where.push(`p.province = $${params.length}`);
  }
  if (filters.excludeId) {
    params.push(filters.excludeId);
    where.push(`p.id != $${params.length}`);
  }
  if (filters.query) {
    params.push(`%${filters.query}%`);
    const idx = `$${params.length}`;
    where.push(
      `(p.title ILIKE ${idx} OR p.place_name ILIKE ${idx} OR p.excerpt ILIKE ${idx} OR p.province ILIKE ${idx})`,
    );
  }

  params.push(filters.limit ?? 30);
  const sql = `${POST_SELECT} WHERE ${where.join(" AND ")} ORDER BY p.published_at DESC NULLS LAST, p.updated_at DESC LIMIT $${params.length}`;
  const { rows } = await pool.query<RawPostRow>(sql, params);
  return rows.map(mapPost);
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  const pool = await getPool();
  const { rows } = await pool.query<RawPostRow>(`${POST_SELECT} WHERE p.slug = $1`, [slug]);
  return rows[0] ? mapPost(rows[0]) : null;
}

export async function getPostById(id: string): Promise<Post | null> {
  const pool = await getPool();
  const { rows } = await pool.query<RawPostRow>(`${POST_SELECT} WHERE p.id = $1`, [id]);
  return rows[0] ? mapPost(rows[0]) : null;
}

export async function listPostsByAuthor(authorId: string): Promise<Post[]> {
  const pool = await getPool();
  const { rows } = await pool.query<RawPostRow>(
    `${POST_SELECT} WHERE p.author_id = $1 ORDER BY p.updated_at DESC`,
    [authorId],
  );
  return rows.map(mapPost);
}

export async function listPostsByStatus(
  status: Exclude<PostStatus, "draft">,
  limit = 50,
): Promise<Post[]> {
  const pool = await getPool();
  const orderCol = status === "pending" ? "p.submitted_at ASC, p.updated_at ASC" : "p.updated_at DESC";
  const { rows } = await pool.query<RawPostRow>(
    `${POST_SELECT} WHERE p.status = $1 ORDER BY ${orderCol} LIMIT $2`,
    [status, limit],
  );
  return rows.map(mapPost);
}

export async function countPostsByStatus(): Promise<Record<PostStatus, number>> {
  const pool = await getPool();
  const out: Record<PostStatus, number> = { draft: 0, pending: 0, published: 0, rejected: 0 };
  const { rows } = await pool.query<{ status: PostStatus; cnt: string }>(
    "SELECT status, COUNT(*) AS cnt FROM posts GROUP BY status",
  );
  for (const r of rows) out[r.status] = Number(r.cnt);
  return out;
}

export async function createDraftPost(input: {
  authorId: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_url: string | null;
  category: Category;
  province: string | null;
  place_name: string | null;
  address: string | null;
  content: DocNode;
}) {
  const pool = await getPool();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO posts (
      id, author_id, title, slug, excerpt, cover_url, category,
      province, place_name, address, content, status, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,'draft',$12,$13)`,
    [
      id,
      input.authorId,
      input.title,
      input.slug,
      input.excerpt,
      input.cover_url,
      input.category,
      input.province,
      input.place_name,
      input.address,
      JSON.stringify(input.content),
      now,
      now,
    ],
  );
  return { id, slug: input.slug, status: "draft" as PostStatus, updated_at: now };
}

export async function updateExistingPost(input: {
  id: string;
  actor: Profile;
  title: string;
  excerpt: string | null;
  cover_url: string | null;
  category: Category;
  province: string | null;
  place_name: string | null;
  address: string | null;
  content: DocNode;
}): Promise<{ id: string; slug: string; status: PostStatus; updated_at: string } | null> {
  const current = await getPostById(input.id);
  if (!current) return null;
  if (current.author_id !== input.actor.id && input.actor.role !== "admin") {
    throw new Error("Bạn không có quyền sửa bài viết này.");
  }

  let nextStatus: PostStatus = current.status;
  let submittedAt = current.submitted_at;
  if (input.actor.role !== "admin" && current.status === "published") {
    nextStatus = "pending";
    submittedAt = new Date().toISOString();
  }

  const now = new Date().toISOString();
  const pool = await getPool();
  await pool.query(
    `UPDATE posts
     SET title = $1, excerpt = $2, cover_url = $3, category = $4,
         province = $5, place_name = $6, address = $7, content = $8::jsonb,
         status = $9, submitted_at = $10, updated_at = $11
     WHERE id = $12`,
    [
      input.title,
      input.excerpt,
      input.cover_url,
      input.category,
      input.province,
      input.place_name,
      input.address,
      JSON.stringify(input.content),
      nextStatus,
      submittedAt,
      now,
      input.id,
    ],
  );
  return { id: current.id, slug: current.slug, status: nextStatus, updated_at: now };
}

export async function markPostPending(id: string, actor: Profile): Promise<PostStatus> {
  const current = await getPostById(id);
  if (!current) throw new Error("Không tìm thấy bài viết.");
  if (current.author_id !== actor.id && actor.role !== "admin") {
    throw new Error("Bạn không có quyền gửi bài viết này.");
  }
  const now = new Date().toISOString();
  const pool = await getPool();
  await pool.query(
    `UPDATE posts
     SET status = 'pending', reject_reason = NULL, submitted_at = $1, updated_at = $2
     WHERE id = $3`,
    [now, now, id],
  );
  return "pending";
}

export async function setPostModeration(
  id: string,
  decision: { status: "published" } | { status: "rejected"; reason: string },
): Promise<{ slug: string }> {
  const current = await getPostById(id);
  if (!current) throw new Error("Không tìm thấy bài viết.");
  const now = new Date().toISOString();
  const pool = await getPool();

  if (decision.status === "published") {
    await pool.query(
      `UPDATE posts
       SET status = 'published', reject_reason = NULL,
           published_at = COALESCE(published_at, $1), updated_at = $2
       WHERE id = $3`,
      [now, now, id],
    );
  } else {
    await pool.query(
      `UPDATE posts
       SET status = 'rejected', reject_reason = $1, updated_at = $2
       WHERE id = $3`,
      [decision.reason, now, id],
    );
  }
  return { slug: current.slug };
}

export async function removePost(id: string, actor: Profile): Promise<void> {
  const current = await getPostById(id);
  if (!current) return;
  if (current.author_id !== actor.id && actor.role !== "admin") {
    throw new Error("Bạn không có quyền xoá bài viết này.");
  }
  const pool = await getPool();
  await pool.query("DELETE FROM posts WHERE id = $1", [id]);
}
