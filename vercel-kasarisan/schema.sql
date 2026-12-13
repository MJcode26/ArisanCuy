-- PostgreSQL / Neon schema for KasArisan (Vercel)
-- Tables are also auto-initialized on first API call via api/_db.ts

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  aktif BOOLEAN NOT NULL DEFAULT FALSE,
  member_id TEXT NOT NULL DEFAULT '',
  is_primary_admin BOOLEAN NOT NULL DEFAULT FALSE,
  added_by_uid TEXT NOT NULL DEFAULT '',
  added_by_username TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_single_primary_admin
  ON users (is_primary_admin)
  WHERE is_primary_admin = TRUE;

CREATE TABLE IF NOT EXISTS arisan_state (
  id TEXT PRIMARY KEY,
  config JSONB NOT NULL,
  members JSONB NOT NULL,
  periods JSONB NOT NULL,
  active_period_id TEXT NOT NULL,
  invitation JSONB NOT NULL,
  public_directory JSONB NOT NULL,
  updated_by_uid TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS member_ledgers (
  uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
