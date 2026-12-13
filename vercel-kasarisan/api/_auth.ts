import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getSql, type SqlClient } from './_db.ts';

export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 32;
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._\-]{2,31}$/;
export const WHATSAPP_PATTERN = /^[0-9]{9,20}$/;
export const MAX_DISPLAY_NAME_LENGTH = 100;
export const MAX_NOTE_LENGTH = 240;
export const MAX_WHATSAPP_LENGTH = 20;

const SESSION_COOKIE_NAME = 'kasarisan_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Ephemeral fallback only when SESSION_SECRET is unset during single-process local testing
const fallbackSecret = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.VERCEL_ENV === 'production') {
    throw new Error(
      'Konfigurasi SESSION_SECRET belum diatur di Environment Variables Vercel.'
    );
  }
  return fallbackSecret;
}

export function normalizeUsername(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/\s+/g, '')
    .slice(0, MAX_USERNAME_LENGTH);
}

export function isValidUsername(raw: string): boolean {
  const norm = normalizeUsername(raw);
  return (
    norm.length >= MIN_USERNAME_LENGTH &&
    norm.length <= MAX_USERNAME_LENGTH &&
    USERNAME_PATTERN.test(norm)
  );
}

export function normalizeWhatsappNumber(raw: string): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return normalized.slice(0, MAX_WHATSAPP_LENGTH);
}

export function isValidWhatsappNumber(raw: string): boolean {
  return WHATSAPP_PATTERN.test(normalizeWhatsappNumber(raw));
}

export function clampString(value: string | null | undefined, maxLen: number): string {
  return String(value || '').trim().slice(0, maxLen);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

interface SessionPayload {
  uid: string;
  username: string;
  exp: number;
}

export function signSessionToken(uid: string, username: string): string {
  const payload: SessionPayload = {
    uid,
    username,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [data, sig] = String(token || '').split('.');
    if (!data || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(data)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!decoded.uid || !decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: VercelResponse, token: string): void {
  const isHttps =
    process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    ...(isHttps ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res: VercelResponse): void {
  const isHttps =
    process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    ...(isHttps ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function verifySameOriginForMutation(req: VercelRequest): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (!origin || !host) return true;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export interface DbUserRow {
  id: string;
  username: string;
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
}

export async function getSessionContext(req: VercelRequest): Promise<{
  sql: SqlClient;
  userRow: DbUserRow | null;
  primaryAdminUid: string | null;
}> {
  const sql = getSql();
  await ensureSchema(sql);

  const authHeader = req.headers.authorization;
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[SESSION_COOKIE_NAME] || '';
  }

  const primaryRows = (await sql`
    SELECT id FROM users WHERE is_primary_admin = TRUE LIMIT 1
  `) as { id: string }[];
  const primaryAdminUid = primaryRows[0]?.id || null;

  if (!token) {
    return { sql, userRow: null, primaryAdminUid };
  }

  const decoded = verifySessionToken(token);
  if (!decoded) {
    return { sql, userRow: null, primaryAdminUid };
  }

  const userRows = (await sql`
    SELECT
      id, username, display_name, whatsapp, note, role, status, aktif,
      member_id, is_primary_admin, added_by_uid, added_by_username,
      created_at, updated_at
    FROM users
    WHERE id = ${decoded.uid}
    LIMIT 1
  `) as DbUserRow[];

  return {
    sql,
    userRow: userRows[0] || null,
    primaryAdminUid,
  };
}

export function buildAccessStateResponse(
  userRow: DbUserRow | null,
  primaryAdminUid: string | null
) {
  const bootstrapClaimed = Boolean(primaryAdminUid);
  if (!userRow) {
    return {
      user: null,
      accessState: {
        status: 'unauthenticated' as const,
        role: null,
        allowedRecord: null,
        requestRecord: null,
        bootstrapClaimed,
        primaryAdminUid,
      },
    };
  }

  const userObj = {
    uid: userRow.id,
    username: userRow.username,
    displayName: userRow.display_name || userRow.username,
    email: `${userRow.username}@kasarisan.app`,
  };

  const allowedRecord =
    userRow.status === 'approved'
      ? {
          id: userRow.id,
          uid: userRow.id,
          username: userRow.username,
          displayName: userRow.display_name,
          whatsapp: userRow.whatsapp,
          memberId: userRow.member_id,
          role: userRow.role,
          aktif: userRow.aktif,
          note: userRow.note,
          addedByUid: userRow.added_by_uid,
          addedByUsername: userRow.added_by_username,
          createdAt: userRow.created_at,
          updatedAt: userRow.updated_at,
        }
      : null;

  const requestRecord = {
    id: userRow.id,
    uid: userRow.id,
    username: userRow.username,
    memberName: userRow.display_name,
    whatsapp: userRow.whatsapp,
    note: userRow.note,
    status: userRow.status,
    createdAt: userRow.created_at,
    updatedAt: userRow.updated_at,
  };

  let status: 'approved' | 'pending' | 'rejected' | 'revoked' = 'pending';
  if (userRow.status === 'approved') {
    status = userRow.aktif ? 'approved' : 'revoked';
  } else if (userRow.status === 'rejected') {
    status = 'rejected';
  } else {
    status = 'pending';
  }

  return {
    user: userObj,
    accessState: {
      status,
      role: status === 'approved' ? userRow.role : null,
      allowedRecord,
      requestRecord,
      bootstrapClaimed,
      primaryAdminUid,
    },
  };
}

export function readJsonBody<T = Record<string, unknown>>(req: VercelRequest): T {
  if (!req.body) return {} as T;
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as T;
  }
  return req.body as T;
}
