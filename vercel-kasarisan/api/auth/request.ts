import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  buildAccessStateResponse,
  clampString,
  getSessionContext,
  isValidWhatsappNumber,
  normalizeWhatsappNumber,
  readJsonBody,
  verifySameOriginForMutation,
} from '../_auth.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Metode tidak diizinkan.' });
    return;
  }
  if (!verifySameOriginForMutation(req)) {
    res.status(403).json({ error: 'Permintaan asal tidak diizinkan.' });
    return;
  }

  try {
    const { sql, userRow, primaryAdminUid } = await getSessionContext(req);
    if (!userRow) {
      res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
      return;
    }
    if (userRow.status !== 'pending') {
      res.status(400).json({ error: 'Pendaftaran Anda sudah diproses oleh admin.' });
      return;
    }

    const body = readJsonBody<{
      memberName?: string;
      whatsapp?: string;
      note?: string;
    }>(req);

    const cleanName = clampString(body.memberName, MAX_DISPLAY_NAME_LENGTH);
    const cleanWa = normalizeWhatsappNumber(body.whatsapp || '');
    const cleanNote = clampString(body.note, MAX_NOTE_LENGTH);

    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi minimal 2 karakter.' });
      return;
    }
    if (!isValidWhatsappNumber(cleanWa)) {
      res.status(400).json({ error: 'Nomor WhatsApp wajib diisi minimal 9 digit angka.' });
      return;
    }

    const updated = (await sql`
      UPDATE users
      SET
        display_name = ${cleanName},
        whatsapp = ${cleanWa},
        note = ${cleanNote},
        updated_at = NOW()
      WHERE id = ${userRow.id} AND status = 'pending'
      RETURNING
        id, username, display_name, whatsapp, note, role, status, aktif,
        member_id, is_primary_admin, added_by_uid, added_by_username,
        created_at, updated_at
    `) as Array<any>;

    res.status(200).json(buildAccessStateResponse(updated[0] || userRow, primaryAdminUid));
  } catch (err) {
    console.error('[api/auth/request]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memperbarui permintaan akses.',
    });
  }
}
