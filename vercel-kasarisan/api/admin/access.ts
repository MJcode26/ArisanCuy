import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  type DbUserRow,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  clampString,
  getSessionContext,
  hashPassword,
  isValidUsername,
  normalizeUsername,
  normalizeWhatsappNumber,
  readJsonBody,
  verifySameOriginForMutation,
} from '../_auth.ts';

function toAllowedRecord(row: DbUserRow) {
  return {
    id: row.id,
    uid: row.id,
    username: row.username,
    displayName: row.display_name,
    whatsapp: row.whatsapp,
    memberId: row.member_id,
    role: row.role,
    aktif: row.aktif,
    note: row.note,
    addedByUid: row.added_by_uid,
    addedByUsername: row.added_by_username,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRequestRecord(row: DbUserRow) {
  return {
    id: row.id,
    uid: row.id,
    username: row.username,
    memberName: row.display_name,
    whatsapp: row.whatsapp,
    note: row.note,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifySameOriginForMutation(req)) {
    res.status(403).json({ error: 'Permintaan asal tidak diizinkan.' });
    return;
  }

  try {
    const { sql, userRow } = await getSessionContext(req);
    if (!userRow || userRow.status !== 'approved' || !userRow.aktif || userRow.role !== 'admin') {
      res.status(403).json({ error: 'Akses khusus Admin.' });
      return;
    }

    if (req.method === 'GET') {
      const rows = (await sql`
        SELECT
          id, username, display_name, whatsapp, note, role, status, aktif,
          member_id, is_primary_admin, added_by_uid, added_by_username,
          created_at, updated_at
        FROM users
        ORDER BY updated_at DESC
        LIMIT 200
      `) as DbUserRow[];

      const allowedUsers = rows
        .filter((r) => r.status === 'approved')
        .map(toAllowedRecord);
      const accessRequests = rows
        .filter((r) => !(r.status === 'approved' && r.is_primary_admin))
        .map(toRequestRecord);

      res.status(200).json({ allowedUsers, accessRequests });
      return;
    }

    if (req.method === 'POST') {
      const body = readJsonBody<Record<string, any>>(req);
      const action = String(body.action || '');

      if (action === 'create') {
        const normUsername = normalizeUsername(body.username || '');
        const password = String(body.password || '');
        const cleanName = clampString(body.displayName, MAX_DISPLAY_NAME_LENGTH);
        const cleanWa = normalizeWhatsappNumber(body.whatsapp || '');
        const role = body.role === 'admin' ? 'admin' : 'member';
        const note = clampString(body.note, MAX_NOTE_LENGTH);
        const memberId = clampString(body.memberId, 128);

        if (!isValidUsername(normUsername)) {
          res.status(400).json({ error: 'Format username tidak valid.' });
          return;
        }
        if (password.length < 6) {
          res.status(400).json({ error: 'Password minimal 6 karakter.' });
          return;
        }
        if (cleanName.length < 2) {
          res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
          return;
        }

        const existing = (await sql`
          SELECT id FROM users WHERE username = ${normUsername} LIMIT 1
        `) as { id: string }[];
        if (existing.length > 0) {
          res.status(409).json({
            error: 'Username sudah terdaftar. Gunakan username lain atau setujui dari daftar permintaan.',
          });
          return;
        }

        const uid = crypto.randomUUID();
        const passwordHash = hashPassword(password);
        const finalMemberId = memberId || `m_${uid.slice(0, 12)}`;

        await sql`
          INSERT INTO users (
            id, username, password_hash, display_name, whatsapp, note,
            role, status, aktif, member_id, is_primary_admin,
            added_by_uid, added_by_username
          ) VALUES (
            ${uid}, ${normUsername}, ${passwordHash}, ${cleanName}, ${cleanWa}, ${note},
            ${role}, 'approved', TRUE, ${finalMemberId}, FALSE,
            ${userRow.id}, ${userRow.username}
          )
        `;

        res.status(201).json({
          uid,
          username: normUsername,
          memberId: finalMemberId,
        });
        return;
      }

      if (action === 'resolve') {
        const targetUid = String(body.uid || '').trim();
        const decision = body.decision === 'rejected' ? 'rejected' : 'approved';
        const role = body.role === 'admin' ? 'admin' : 'member';
        const note = clampString(body.note, MAX_NOTE_LENGTH);
        const memberId = clampString(body.memberId, 128);

        if (!targetUid) {
          res.status(400).json({ error: 'ID pengguna tidak valid.' });
          return;
        }

        const targetRows = (await sql`
          SELECT id, is_primary_admin, whatsapp, display_name
          FROM users
          WHERE id = ${targetUid}
          LIMIT 1
        `) as Array<{
          id: string;
          is_primary_admin: boolean;
          whatsapp: string;
          display_name: string;
        }>;
        const target = targetRows[0];
        if (!target) {
          res.status(404).json({ error: 'Akun pendaftar tidak ditemukan.' });
          return;
        }
        if (target.is_primary_admin) {
          res.status(403).json({ error: 'Admin utama sistem tidak dapat diubah.' });
          return;
        }

        const nextStatus = decision;
        const nextAktif = decision === 'approved';
        const nextRole = decision === 'approved' ? role : 'member';

        await sql`
          UPDATE users
          SET
            status = ${nextStatus},
            aktif = ${nextAktif},
            role = ${nextRole},
            member_id = CASE WHEN ${nextStatus} = 'approved' AND ${memberId} <> '' THEN ${memberId} ELSE member_id END,
            note = ${note},
            added_by_uid = ${userRow.id},
            added_by_username = ${userRow.username},
            updated_at = NOW()
          WHERE id = ${targetUid} AND is_primary_admin = FALSE
        `;

        res.status(200).json({ ok: true });
        return;
      }

      if (action === 'patch') {
        const targetUid = String(body.uid || '').trim();
        if (!targetUid) {
          res.status(400).json({ error: 'ID pengguna tidak valid.' });
          return;
        }

        const targetRows = (await sql`
          SELECT id, is_primary_admin, role, aktif, display_name, whatsapp, member_id, note
          FROM users
          WHERE id = ${targetUid}
          LIMIT 1
        `) as Array<DbUserRow>;
        const target = targetRows[0];
        if (!target) {
          res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
          return;
        }
        if (target.is_primary_admin) {
          res.status(403).json({ error: 'Admin utama sistem dilindungi.' });
          return;
        }

        const nextRole =
          body.role === 'admin' || body.role === 'member' ? body.role : target.role;
        const nextAktif =
          typeof body.aktif === 'boolean' ? body.aktif : target.aktif;
        const nextName =
          body.displayName !== undefined
            ? clampString(body.displayName, MAX_DISPLAY_NAME_LENGTH)
            : target.display_name;
        const nextWa =
          body.whatsapp !== undefined
            ? normalizeWhatsappNumber(body.whatsapp)
            : target.whatsapp;
        const nextNote =
          body.note !== undefined ? clampString(body.note, MAX_NOTE_LENGTH) : target.note;

        await sql`
          UPDATE users
          SET
            role = ${nextRole},
            aktif = ${nextAktif},
            display_name = ${nextName},
            whatsapp = ${nextWa},
            note = ${nextNote},
            added_by_uid = ${userRow.id},
            added_by_username = ${userRow.username},
            updated_at = NOW()
          WHERE id = ${targetUid} AND is_primary_admin = FALSE
        `;

        res.status(200).json({ ok: true });
        return;
      }

      res.status(400).json({ error: 'Aksi tidak dikenal.' });
      return;
    }

    if (req.method === 'DELETE') {
      const targetUid = String(req.query.uid || '').trim();
      const deleteType = String(req.query.type || 'allowed');
      if (!targetUid) {
        res.status(400).json({ error: 'ID pengguna wajib disertakan.' });
        return;
      }

      const targetRows = (await sql`
        SELECT id, is_primary_admin FROM users WHERE id = ${targetUid} LIMIT 1
      `) as Array<{ id: string; is_primary_admin: boolean }>;
      const target = targetRows[0];
      if (!target) {
        res.status(404).json({ error: 'Akun tidak ditemukan.' });
        return;
      }
      if (target.is_primary_admin) {
        res.status(403).json({ error: 'Admin utama sistem tidak dapat dihapus.' });
        return;
      }

      if (deleteType === 'allowed' || deleteType === 'request') {
        await sql`
          DELETE FROM users WHERE id = ${targetUid} AND is_primary_admin = FALSE
        `;
      }

      res.status(200).json({ ok: true });
      return;
    }

    res.status(405).json({ error: 'Metode tidak diizinkan.' });
  } catch (err) {
    console.error('[api/admin/access]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memproses data akses admin.',
    });
  }
}
