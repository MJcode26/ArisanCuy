import { AppUser, apiFetch, setInMemoryAuthToken } from './apiClient';
import {
  MAX_USERNAME_LENGTH,
  MIN_USERNAME_LENGTH,
  USERNAME_PATTERN,
  isValidUsername,
  normalizeUsername,
} from './googleAuth';

export {
  MIN_USERNAME_LENGTH,
  MAX_USERNAME_LENGTH,
  USERNAME_PATTERN,
  isValidUsername,
  normalizeUsername,
};

export const WHATSAPP_PATTERN = /^[0-9]{9,20}$/;
export const MAX_DISPLAY_NAME_LENGTH = 100;
export const MAX_NOTE_LENGTH = 240;
export const MAX_WHATSAPP_LENGTH = 20;

export type AccessRole = 'admin' | 'member';
export type AccessRequestStatus = 'pending' | 'approved' | 'rejected';

export interface AllowedUserRecord {
  id: string;
  uid: string;
  username: string;
  displayName: string;
  whatsapp: string;
  memberId: string;
  role: AccessRole;
  aktif: boolean;
  note: string;
  addedByUid: string;
  addedByUsername: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AccessRequestRecord {
  id: string;
  uid: string;
  username: string;
  memberName: string;
  whatsapp: string;
  note: string;
  status: AccessRequestStatus;
  createdAt: string | null;
  updatedAt: string | null;
}

export type GateStatus =
  | 'checking'
  | 'unauthenticated'
  | 'approved'
  | 'pending'
  | 'rejected'
  | 'revoked';

export interface UserAccessState {
  status: GateStatus;
  role: AccessRole | null;
  allowedRecord: AllowedUserRecord | null;
  requestRecord: AccessRequestRecord | null;
  bootstrapClaimed: boolean | null;
  primaryAdminUid: string | null;
}

export function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return normalized.slice(0, MAX_WHATSAPP_LENGTH);
}

export function isValidWhatsappNumber(raw: string): boolean {
  const normalized = normalizeWhatsappNumber(raw);
  return WHATSAPP_PATTERN.test(normalized);
}

export async function registerPendingAccount(payload: {
  username: string;
  password: string;
  memberName: string;
  whatsapp: string;
  note: string;
}): Promise<{
  username: string;
  canClaimAdmin: boolean;
  user: AppUser | null;
  accessState: UserAccessState;
}> {
  const res = await apiFetch<{
    username: string;
    canClaimAdmin: boolean;
    user: AppUser | null;
    accessState: UserAccessState;
    token?: string;
  }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (res.token) {
    setInMemoryAuthToken(res.token);
  }
  return res;
}

export async function claimFirstAdminAccount(payload: {
  displayName: string;
  whatsapp?: string;
}): Promise<{ user: AppUser | null; accessState: UserAccessState }> {
  return apiFetch<{ user: AppUser | null; accessState: UserAccessState }>(
    '/api/auth/claim-admin',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function submitAccessRequest(payload: {
  memberName: string;
  whatsapp: string;
  note: string;
}): Promise<{ user: AppUser | null; accessState: UserAccessState }> {
  return apiFetch<{ user: AppUser | null; accessState: UserAccessState }>(
    '/api/auth/request',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchAdminAccessCollections(): Promise<{
  allowedUsers: AllowedUserRecord[];
  accessRequests: AccessRequestRecord[];
}> {
  return apiFetch<{
    allowedUsers: AllowedUserRecord[];
    accessRequests: AccessRequestRecord[];
  }>('/api/admin/access', { method: 'GET' });
}

export async function createUserAccountAsAdmin(payload: {
  username: string;
  password: string;
  displayName: string;
  whatsapp: string;
  role: AccessRole;
  note: string;
  memberId: string;
}): Promise<{ uid: string; username: string; memberId: string }> {
  return apiFetch<{ uid: string; username: string; memberId: string }>(
    '/api/admin/access',
    {
      method: 'POST',
      body: JSON.stringify({
        action: 'create',
        ...payload,
      }),
    }
  );
}

export async function resolveAccessRequest(payload: {
  uid: string;
  decision: 'approved' | 'rejected';
  role: AccessRole;
  note: string;
  memberId: string;
}): Promise<void> {
  await apiFetch('/api/admin/access', {
    method: 'POST',
    body: JSON.stringify({
      action: 'resolve',
      ...payload,
    }),
  });
}

export async function patchAllowedUser(
  uid: string,
  patch: {
    role?: AccessRole;
    aktif?: boolean;
    displayName?: string;
    whatsapp?: string;
    note?: string;
  }
): Promise<void> {
  await apiFetch('/api/admin/access', {
    method: 'POST',
    body: JSON.stringify({
      action: 'patch',
      uid,
      ...patch,
    }),
  });
}

export async function removeAllowedUser(uid: string): Promise<void> {
  await apiFetch(`/api/admin/access?type=allowed&uid=${encodeURIComponent(uid)}`, {
    method: 'DELETE',
  });
}

export async function deleteAccessRequest(uid: string): Promise<void> {
  await apiFetch(`/api/admin/access?type=request&uid=${encodeURIComponent(uid)}`, {
    method: 'DELETE',
  });
}
