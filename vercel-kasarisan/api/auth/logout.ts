import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearSessionCookie } from '../_auth.ts';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Metode tidak diizinkan.' });
    return;
  }
  clearSessionCookie(res);
  res.status(200).json({ ok: true });
}
