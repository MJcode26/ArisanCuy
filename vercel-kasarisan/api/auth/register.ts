import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  buildAccessStateResponse,
  clampString,
  hashPassword,
  isValidUsername,
  isValidWhatsappNumber,
  normalizeUsername,
  normalizeWhatsappNumber,
  readJsonBody,
  setSessionCookie,
  signSessionToken,
} from '../_auth.ts';
import { ensureSchema, getSql } from '../_db.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Metode tidak diizinkan.' });
    return;
  }

  try {
    const body = readJsonBody<{
      username?: string;
      password?: string;
      memberName?: string;
      whatsapp?: string;
      note?: string;
    }>(req);

    const normUsername = normalizeUsername(body.username || '');
    const password = String(body.password || '');
    const cleanName = clampString(body.memberName, MAX_DISPLAY_NAME_LENGTH);
    const cleanWa = normalizeWhatsappNumber(body.whatsapp || '');
    const cleanNote = clampString(body.note, MAX_NOTE_LENGTH);

    if (!isValidUsername(normUsername)) {
      res.status(400).json({
        error:
          'Username harus 3–32 karakter (huruf kecil, angka, titik, underscore, atau tanda hubung).',
      });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi minimal 2 karakter.' });
      return;
    }
    if (!isValidWhatsappNumber(cleanWa)) {
      res.status(400).json({ error: 'Nomor WhatsApp wajib diisi minimal 9 digit angka.' });
      return;
    }

    const sql = getSql();
    await ensureSchema(sql);

    const existing = (await sql`
      SELECT id FROM users WHERE username = ${normUsername} LIMIT 1
    `) as { id: string }[];
    if (existing.length > 0) {
      res.status(409).json({
        error: 'Username ini sudah digunakan. Silakan masuk atau gunakan username lain.',
      });
      return;
    }

    const primaryRows = (await sql`
      SELECT id FROM users WHERE is_primary_admin = TRUE LIMIT 1
    `) as { id: string }[];
    const canClaimAdmin = primaryRows.length === 0;

    const uid = crypto.randomUUID();
    const passwordHash = hashPassword(password);

    const inserted = (await sql`
      INSERT INTO users (
        id, username, password_hash, display_name, whatsapp, note, role, status, aktif
      ) VALUES (
        ${uid}, ${normUsername}, ${passwordHash}, ${cleanName}, ${cleanWa}, ${cleanNote}, 'member', 'pending', FALSE
      )
      RETURNING
        id, username, display_name, whatsapp, note, role, status, aktif,
        member_id, is_primary_admin, added_by_uid, added_by_username,
        created_at, updated_at
    `) as Array<any>;

    const userRow = inserted[0];

    if (canClaimAdmin) {
      const token = signSessionToken(userRow.id, userRow.username);
      setSessionCookie(res, token);
      res.status(201).json({
        username: normUsername,
        canClaimAdmin: true,
        ...buildAccessStateResponse(userRow, null),
        token,
      });
      return;
    }

    res.status(201).json({
      username: normUsername,
      canClaimAdmin: false,
      user: null,
      accessState: {
        status: 'unauthenticated',
        role: null,
        allowedRecord: null,
        requestRecord: null,
        bootstrapClaimed: true,
        primaryAdminUid: primaryRows[0]?.id || null,
      },
    });
  } catch (err) {
    console.error('[api/auth/register]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal mendaftarkan akun.',
    });
  }
}
