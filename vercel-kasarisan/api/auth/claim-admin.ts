import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  MAX_DISPLAY_NAME_LENGTH,
  buildAccessStateResponse,
  clampString,
  getSessionContext,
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
    const { sql, userRow } = await getSessionContext(req);
    if (!userRow) {
      res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
      return;
    }

    const body = readJsonBody<{ displayName?: string; whatsapp?: string }>(req);
    const displayName =
      clampString(body.displayName, MAX_DISPLAY_NAME_LENGTH) ||
      userRow.display_name ||
      userRow.username;
    const whatsapp = normalizeWhatsappNumber(body.whatsapp || userRow.whatsapp || '');

    const updated = (await sql`
      UPDATE users
      SET
        role = 'admin',
        status = 'approved',
        aktif = TRUE,
        is_primary_admin = TRUE,
        display_name = ${displayName},
        whatsapp = ${whatsapp},
        note = 'Admin Utama sistem',
        added_by_uid = ${userRow.id},
        added_by_username = ${userRow.username},
        updated_at = NOW()
      WHERE id = ${userRow.id}
        AND NOT EXISTS (
          SELECT 1 FROM users u2 WHERE u2.is_primary_admin = TRUE
        )
      RETURNING
        id, username, display_name, whatsapp, note, role, status, aktif,
        member_id, is_primary_admin, added_by_uid, added_by_username,
        created_at, updated_at
    `) as Array<any>;

    if (updated.length === 0) {
      res.status(409).json({
        error: 'Admin Utama sudah ditetapkan oleh akun lain.',
      });
      return;
    }

    res.status(200).json(buildAccessStateResponse(updated[0], updated[0].id));
  } catch (err) {
    console.error('[api/auth/claim-admin]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal menetapkan Admin Utama.',
    });
  }
}
