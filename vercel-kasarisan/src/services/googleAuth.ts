import { AppUser, apiFetch, setInMemoryAuthToken } from './apiClient';
import type { UserAccessState } from './accessControl';

export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 32;
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._\-]{2,31}$/;
export const SYNTHETIC_EMAIL_DOMAIN = 'kasarisan.app';

export interface SheetsAuthAccount {
  email: string;
  displayName: string;
}

export function normalizeUsername(raw: string): string {
  return raw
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

export function authEmailToUsername(email?: string | null): string {
  if (!email) return '';
  const lower = email.trim().toLowerCase();
  const suffix = `@${SYNTHETIC_EMAIL_DOMAIN}`;
  if (lower.endsWith(suffix)) {
    return normalizeUsername(lower.slice(0, -suffix.length));
  }
  const atIndex = lower.indexOf('@');
  return normalizeUsername(atIndex >= 0 ? lower.slice(0, atIndex) : lower);
}

export function formatAuthError(error: unknown): string {
  return error instanceof Error ? error.message : 'Terjadi kesalahan autentikasi.';
}

export async function signInWithUsernamePassword(
  username: string,
  password: string
): Promise<{ user: AppUser; accessState: UserAccessState }> {
  const norm = normalizeUsername(username);
  if (!isValidUsername(norm)) {
    throw new Error(
      'Username harus 3–32 karakter (huruf kecil, angka, titik, underscore, atau tanda hubung).'
    );
  }
  if (!password) {
    throw new Error('Password wajib diisi.');
  }

  const res = await apiFetch<{
    user: AppUser;
    accessState: UserAccessState;
    token?: string;
  }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: norm, password }),
  });

  if (res.token) {
    setInMemoryAuthToken(res.token);
  }
  return { user: res.user, accessState: res.accessState };
}

export async function fetchCurrentSession(): Promise<{
  user: AppUser | null;
  accessState: UserAccessState;
}> {
  return apiFetch<{ user: AppUser | null; accessState: UserAccessState }>(
    '/api/auth/session',
    { method: 'GET' }
  );
}

export async function logout(): Promise<void> {
  setInMemoryAuthToken(null);
  await apiFetch('/api/auth/logout', { method: 'POST' });
}
