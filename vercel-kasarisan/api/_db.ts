import { neon } from '@neondatabase/serverless';

export type SqlClient = ReturnType<typeof neon>;

let schemaInitPromise: Promise<void> | null = null;

export function getSql(): SqlClient {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      'Konfigurasi DATABASE_URL belum diatur. Hubungkan database Neon Postgres di menu Storage Vercel terlebih dahulu.'
    );
  }
  return neon(databaseUrl);
}

export async function ensureSchema(sql: SqlClient): Promise<void> {
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      await sql`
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
        )
      `;
      await sql`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_single_primary_admin
        ON users (is_primary_admin)
        WHERE is_primary_admin = TRUE
      `;
      await sql`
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
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS member_ledgers (
          uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }
  await schemaInitPromise;
}
