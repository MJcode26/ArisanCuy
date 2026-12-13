import type { VercelRequest, VercelResponse } from '@vercel/node';
import { buildAccessStateResponse, getSessionContext } from '../_auth.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Metode tidak diizinkan.' });
    return;
  }
  try {
    const { userRow, primaryAdminUid } = await getSessionContext(req);
    res.status(200).json(buildAccessStateResponse(userRow, primaryAdminUid));
  } catch (err) {
    console.error('[api/auth/session]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memeriksa sesi pengguna.',
    });
  }
}
