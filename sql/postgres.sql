-- =============================================================
-- Vivu – PostgreSQL Schema
-- Hệ thống sẽ TỰ ĐỘNG chạy schema này khi kết nối DATABASE_URL,
-- hoặc bạn có thể chạy thủ công trong pgAdmin / DBeaver / psql.
-- =============================================================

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
  status         TEXT NOT NULL DEFAULT 'draft'
                   CHECK (status IN ('draft', 'pending', 'published', 'rejected')),
  reject_reason  TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at   TIMESTAMPTZ,
  published_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS posts_status_published_idx ON posts (status, published_at DESC);
CREATE INDEX IF NOT EXISTS posts_author_idx ON posts (author_id, updated_at DESC);
