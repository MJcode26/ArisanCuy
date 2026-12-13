import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  getSessionContext,
  readJsonBody,
  verifySameOriginForMutation,
} from '../_auth.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifySameOriginForMutation(req)) {
    res.status(403).json({ error: 'Permintaan asal tidak diizinkan.' });
    return;
  }

  try {
    const { sql, userRow } = await getSessionContext(req);
    if (!userRow || userRow.status !== 'approved' || !userRow.aktif) {
      res.status(403).json({ error: 'Akun Anda belum disetujui atau sedang nonaktif.' });
      return;
    }

    if (req.method === 'GET') {
      const stateRows = (await sql`
        SELECT config, members, periods, active_period_id, invitation, public_directory
        FROM arisan_state
        WHERE id = 'state'
        LIMIT 1
      `) as Array<{
        config: unknown;
        members: unknown;
        periods: unknown;
        active_period_id: string;
        invitation: unknown;
        public_directory: unknown;
      }>;

      const row = stateRows[0];

      if (userRow.role === 'admin') {
        res.status(200).json({
          adminState: row
            ? {
                config: row.config,
                members: row.members,
                periods: row.periods,
                activePeriodId: row.active_period_id,
                invitation: row.invitation,
              }
            : null,
        });
        return;
      }

      const ledgerRows = (await sql`
        SELECT payload FROM member_ledgers WHERE uid = ${userRow.id} LIMIT 1
      `) as Array<{ payload: unknown }>;

      res.status(200).json({
        publicDirectory: row ? row.public_directory : null,
        personalLedger: ledgerRows[0]?.payload || null,
      });
      return;
    }

    if (req.method === 'PUT') {
      if (userRow.role !== 'admin') {
        res.status(403).json({ error: 'Hanya Admin yang dapat menyimpan perubahan arisan.' });
        return;
      }

      const body = readJsonBody<{
        config?: unknown;
        members?: unknown;
        periods?: unknown;
        activePeriodId?: string;
        invitation?: unknown;
        publicDirectory?: unknown;
        memberLedgers?: Array<{ uid: string; payload: unknown }>;
      }>(req);

      if (!body.config || !Array.isArray(body.members) || !Array.isArray(body.periods)) {
        res.status(400).json({ error: 'Format data arisan tidak valid.' });
        return;
      }

      const activePeriodId = String(body.activePeriodId || '');

      await sql`
        INSERT INTO arisan_state (
          id, config, members, periods, active_period_id, invitation, public_directory, updated_by_uid, updated_at
        ) VALUES (
          'state',
          ${JSON.stringify(body.config)}::jsonb,
          ${JSON.stringify(body.members)}::jsonb,
          ${JSON.stringify(body.periods)}::jsonb,
          ${activePeriodId},
          ${JSON.stringify(body.invitation || {})}::jsonb,
          ${JSON.stringify(body.publicDirectory || {})}::jsonb,
          ${userRow.id},
          NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          config = EXCLUDED.config,
          members = EXCLUDED.members,
          periods = EXCLUDED.periods,
          active_period_id = EXCLUDED.active_period_id,
          invitation = EXCLUDED.invitation,
          public_directory = EXCLUDED.public_directory,
          updated_by_uid = EXCLUDED.updated_by_uid,
          updated_at = NOW()
      `;

      if (Array.isArray(body.memberLedgers)) {
        for (const entry of body.memberLedgers) {
          if (!entry?.uid || !entry?.payload) continue;
          await sql`
            INSERT INTO member_ledgers (uid, payload, updated_at)
            SELECT id, ${JSON.stringify(entry.payload)}::jsonb, NOW()
            FROM users
            WHERE id = ${entry.uid} AND status = 'approved' AND aktif = TRUE
            ON CONFLICT (uid) DO UPDATE SET
              payload = EXCLUDED.payload,
              updated_at = NOW()
          `;
        }
      }

      res.status(200).json({ ok: true });
      return;
    }

    res.status(405).json({ error: 'Metode tidak diizinkan.' });
  } catch (err) {
    console.error('[api/arisan/state]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal mengakses data arisan.',
    });
  }
}
