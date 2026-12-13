import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  buildAccessStateResponse,
  isValidUsername,
  normalizeUsername,
  readJsonBody,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '../_auth.ts';
import { ensureSchema, getSql } from '../_db.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Metode tidak diizinkan.' });
    return;
  }

  try {
    const body = readJsonBody<{ username?: string; password?: string }>(req);
    const normUsername = normalizeUsername(body.username || '');
    const password = String(body.password || '');

    if (!isValidUsername(normUsername) || !password) {
      res.status(400).json({
        error: 'Username dan password wajib diisi dengan format yang benar.',
      });
      return;
    }

    const sql = getSql();
    await ensureSchema(sql);

    const rows = (await sql`
      SELECT
        id, username, password_hash, display_name, whatsapp, note, role, status, aktif,
        member_id, is_primary_admin, added_by_uid, added_by_username,
        created_at, updated_at
      FROM users
      WHERE username = ${normUsername}
      LIMIT 1
    `) as Array<{
      id: string;
      username: string;
      password_hash: string;
      display_name: string;
      whatsapp: string;
      note: string;
      role: 'admin' | 'member';
      status: 'pending' | 'approved' | 'rejected';
      aktif: boolean;
      member_id: string;
      is_primary_admin: boolean;
      added_by_uid: string;
      added_by_username: string;
      created_at: string;
      updated_at: string;
    }>;

    const found = rows[0];
    if (!found || !verifyPassword(password, found.password_hash)) {
      res.status(401).json({
        error: 'Username atau password salah. Pastikan akun Anda sudah terdaftar dan password sesuai.',
      });
      return;
    }

    const primaryRows = (await sql`
      SELECT id FROM users WHERE is_primary_admin = TRUE LIMIT 1
    `) as { id: string }[];
    const primaryAdminUid = primaryRows[0]?.id || null;

    const token = signSessionToken(found.id, found.username);
    setSessionCookie(res, token);

    const state = buildAccessStateResponse(found, primaryAdminUid);
    res.status(200).json({ ...state, token });
  } catch (err) {
    console.error('[api/auth/login]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal masuk ke sistem.',
    });
  }
}
