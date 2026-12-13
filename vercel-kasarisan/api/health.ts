import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getSql } from './_db.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Metode tidak diizinkan.' });
    return;
  }
  try {
    const sql = getSql();
    await ensureSchema(sql);
    await sql`SELECT 1`;
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[api/health]', err);
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Database belum terhubung.',
    });
  }
}
