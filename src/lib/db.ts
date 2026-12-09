import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Database from "better-sqlite3";
import { SAMPLE_POSTS } from "./sample-posts";
import type { Category, DocNode, Post, PostStatus, Profile, Role } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = process.env.DATABASE_PATH || path.join(DATA_DIR, "vivu.db");

declare global {
  var __vivuDb: Database.Database | undefined;
}

function initSchema(db: Database.Database) {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY,
      google_id   TEXT UNIQUE,
      email       TEXT UNIQUE NOT NULL,
      full_name   TEXT,
      avatar_url  TEXT,
      role        TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'admin')),
      created_at  TEXT NOT NULL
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
      content        TEXT NOT NULL DEFAULT '{"type":"doc","content":[]}',
      status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'published', 'rejected')),
      reject_reason  TEXT,
      created_at     TEXT NOT NULL,
      updated_at     TEXT NOT NULL,
      submitted_at   TEXT,
      published_at   TEXT
    );

    CREATE INDEX IF NOT EXISTS posts_status_published_idx ON posts (status, published_at DESC);
    CREATE INDEX IF NOT EXISTS posts_author_idx ON posts (author_id, updated_at DESC);
  `);

  // Seed bài mẫu lần đầu tiên nếu DB trống
  const row = db.prepare("SELECT COUNT(*) as cnt FROM posts").get() as { cnt: number };
  if (row.cnt === 0) {
    const insertUser = db.prepare(`
      INSERT OR IGNORE INTO users (id, email, full_name, avatar_url, role, created_at)
      VALUES (@id, @email, @full_name, @avatar_url, 'client', @created_at)
    `);
    const insertPost = db.prepare(`
      INSERT OR IGNORE INTO posts (
        id, author_id, title, slug, excerpt, cover_url, category,
        province, place_name, address, content, status,
        created_at, updated_at, submitted_at, published_at
      ) VALUES (
        @id, @author_id, @title, @slug, @excerpt, @cover_url, @category,
        @province, @place_name, @address, @content, @status,
        @created_at, @updated_at, @submitted_at, @published_at
      )
    `);

    const seedTx = db.transaction(() => {
      for (const p of SAMPLE_POSTS) {
        insertUser.run({
          id: p.author_id,
          email: `${p.author_id}@vivu.local`,
          full_name: p.author?.full_name ?? "Tác giả Vivu",
          avatar_url: p.author?.avatar_url ?? null,
          created_at: p.created_at,
        });
        insertPost.run({
          id: p.id,
          author_id: p.author_id,
          title: p.title,
          slug: p.slug,
          excerpt: p.excerpt,
          cover_url: p.cover_url,
          category: p.category,
          province: p.province,
          place_name: p.place_name,
          address: p.address,
          content: JSON.stringify(p.content),
          status: p.status,
          created_at: p.created_at,
          updated_at: p.updated_at,
          submitted_at: p.submitted_at,
          published_at: p.published_at,
        });
      }
    });
    seedTx();
  }
}

export function getDb(): Database.Database {
  if (!globalThis.__vivuDb) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    const db = new Database(DB_PATH);
    initSchema(db);
    globalThis.__vivuDb = db;
  }
  return globalThis.__vivuDb;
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
  content: string;
  status: PostStatus;
  reject_reason: string | null;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  published_at: string | null;
  author_full_name?: string | null;
  author_avatar_url?: string | null;
}

function mapPost(row: RawPostRow): Post {
  let content: DocNode = { type: "doc", content: [] };
  try {
    content = JSON.parse(row.content) as DocNode;
  } catch {
    // fallback empty doc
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
    created_at: row.created_at,
    updated_at: row.updated_at,
    submitted_at: row.submitted_at,
    published_at: row.published_at,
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

export function upsertUser(input: {
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  google_id?: string | null;
  forceRole?: Role;
}): Profile {
  const db = getDb();
  const email = input.email.trim().toLowerCase();
  const admins = configuredAdminEmails();

  const existing = db
    .prepare("SELECT id, email, full_name, avatar_url, role FROM users WHERE email = ?")
    .get(email) as Profile | undefined;

  if (existing) {
    const nextRole: Role =
      input.forceRole ?? (admins.includes(email) ? "admin" : existing.role);
    db.prepare(
      `UPDATE users
       SET full_name = COALESCE(?, full_name),
           avatar_url = COALESCE(?, avatar_url),
           google_id = COALESCE(?, google_id),
           role = ?
       WHERE id = ?`,
    ).run(input.full_name, input.avatar_url, input.google_id ?? null, nextRole, existing.id);

    return db
      .prepare("SELECT id, email, full_name, avatar_url, role FROM users WHERE id = ?")
      .get(existing.id) as Profile;
  }

  // Nếu chưa cấu hình ADMIN_EMAILS, tài khoản đăng nhập thật đầu tiên sẽ tự động là Admin
  let role: Role = "client";
  if (input.forceRole) {
    role = input.forceRole;
  } else if (admins.length > 0) {
    role = admins.includes(email) ? "admin" : "client";
  } else {
    const adminCount = db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'")
      .get() as { cnt: number };
    if (adminCount.cnt === 0) role = "admin";
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, google_id, email, full_name, avatar_url, role, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, input.google_id ?? null, email, input.full_name, input.avatar_url, role, now);

  return {
    id,
    email,
    full_name: input.full_name,
    avatar_url: input.avatar_url,
    role,
  };
}

export function getUserById(id: string): Profile | null {
  const db = getDb();
  const row = db
    .prepare("SELECT id, email, full_name, avatar_url, role FROM users WHERE id = ?")
    .get(id) as Profile | undefined;
  return row ?? null;
}

// ---------- Posts ----------

const POST_SELECT = `
  SELECT p.*,
         u.full_name  AS author_full_name,
         u.avatar_url AS author_avatar_url
  FROM posts p
  LEFT JOIN users u ON u.id = p.author_id
`;

export function listPublishedPosts(filters: {
  category?: Category;
  province?: string;
  query?: string;
  excludeId?: string;
  limit?: number;
} = {}): Post[] {
  const db = getDb();
  const where: string[] = ["p.status = 'published'"];
  const params: unknown[] = [];

  if (filters.category) {
    where.push("p.category = ?");
    params.push(filters.category);
  }
  if (filters.province) {
    where.push("p.province = ?");
    params.push(filters.province);
  }
  if (filters.excludeId) {
    where.push("p.id != ?");
    params.push(filters.excludeId);
  }
  if (filters.query) {
    const q = `%${filters.query}%`;
    where.push("(p.title LIKE ? OR p.place_name LIKE ? OR p.excerpt LIKE ? OR p.province LIKE ?)");
    params.push(q, q, q, q);
  }

  params.push(filters.limit ?? 30);

  const sql = `${POST_SELECT} WHERE ${where.join(" AND ")} ORDER BY p.published_at DESC, p.updated_at DESC LIMIT ?`;
  const rows = db.prepare(sql).all(...params) as RawPostRow[];
  return rows.map(mapPost);
}

export function getPostBySlug(slug: string): Post | null {
  const db = getDb();
  const row = db.prepare(`${POST_SELECT} WHERE p.slug = ?`).get(slug) as RawPostRow | undefined;
  return row ? mapPost(row) : null;
}

export function getPostById(id: string): Post | null {
  const db = getDb();
  const row = db.prepare(`${POST_SELECT} WHERE p.id = ?`).get(id) as RawPostRow | undefined;
  return row ? mapPost(row) : null;
}

export function listPostsByAuthor(authorId: string): Post[] {
  const db = getDb();
  const rows = db
    .prepare(`${POST_SELECT} WHERE p.author_id = ? ORDER BY p.updated_at DESC`)
    .all(authorId) as RawPostRow[];
  return rows.map(mapPost);
}

export function listPostsByStatus(status: Exclude<PostStatus, "draft">, limit = 50): Post[] {
  const db = getDb();
  const orderCol = status === "pending" ? "p.submitted_at ASC, p.updated_at ASC" : "p.updated_at DESC";
  const rows = db
    .prepare(`${POST_SELECT} WHERE p.status = ? ORDER BY ${orderCol} LIMIT ?`)
    .all(status, limit) as RawPostRow[];
  return rows.map(mapPost);
}

export function countPostsByStatus(): Record<PostStatus, number> {
  const db = getDb();
  const rows = db
    .prepare("SELECT status, COUNT(*) as cnt FROM posts GROUP BY status")
    .all() as { status: PostStatus; cnt: number }[];
  const out: Record<PostStatus, number> = { draft: 0, pending: 0, published: 0, rejected: 0 };
  for (const r of rows) out[r.status] = r.cnt;
  return out;
}

export function createDraftPost(input: {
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
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO posts (
      id, author_id, title, slug, excerpt, cover_url, category,
      province, place_name, address, content, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`,
  ).run(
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
  );
  return { id, slug: input.slug, status: "draft" as PostStatus, updated_at: now };
}

export function updateExistingPost(input: {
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
}): { id: string; slug: string; status: PostStatus; updated_at: string } | null {
  const db = getDb();
  const current = getPostById(input.id);
  if (!current) return null;
  if (current.author_id !== input.actor.id && input.actor.role !== "admin") {
    throw new Error("Bạn không có quyền sửa bài viết này.");
  }

  // Nếu client sửa bài đã đăng -> bài chuyển về pending để Admin duyệt lại
  let nextStatus: PostStatus = current.status;
  let submittedAt = current.submitted_at;
  if (input.actor.role !== "admin" && current.status === "published") {
    nextStatus = "pending";
    submittedAt = new Date().toISOString();
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE posts
     SET title = ?, excerpt = ?, cover_url = ?, category = ?,
         province = ?, place_name = ?, address = ?, content = ?,
         status = ?, submitted_at = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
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
  );

  return { id: current.id, slug: current.slug, status: nextStatus, updated_at: now };
}

export function markPostPending(id: string, actor: Profile): PostStatus {
  const db = getDb();
  const current = getPostById(id);
  if (!current) throw new Error("Không tìm thấy bài viết.");
  if (current.author_id !== actor.id && actor.role !== "admin") {
    throw new Error("Bạn không có quyền gửi bài viết này.");
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE posts
     SET status = 'pending', reject_reason = NULL, submitted_at = ?, updated_at = ?
     WHERE id = ?`,
  ).run(now, now, id);
  return "pending";
}

export function setPostModeration(
  id: string,
  decision: { status: "published" } | { status: "rejected"; reason: string },
): { slug: string } {
  const db = getDb();
  const current = getPostById(id);
  if (!current) throw new Error("Không tìm thấy bài viết.");
  const now = new Date().toISOString();
  if (decision.status === "published") {
    db.prepare(
      `UPDATE posts
       SET status = 'published', reject_reason = NULL, published_at = COALESCE(published_at, ?), updated_at = ?
       WHERE id = ?`,
    ).run(now, now, id);
  } else {
    db.prepare(
      `UPDATE posts
       SET status = 'rejected', reject_reason = ?, updated_at = ?
       WHERE id = ?`,
    ).run(decision.reason, now, id);
  }
  return { slug: current.slug };
}

export function removePost(id: string, actor: Profile) {
  const db = getDb();
  const current = getPostById(id);
  if (!current) return;
  if (current.author_id !== actor.id && actor.role !== "admin") {
    throw new Error("Bạn không có quyền xoá bài viết này.");
  }
  db.prepare("DELETE FROM posts WHERE id = ?").run(id);
}
