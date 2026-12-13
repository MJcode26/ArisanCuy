import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  MAX_USERNAME_LENGTH,
  MIN_USERNAME_LENGTH,
  USERNAME_PATTERN,
  auth,
  authEmailToUsername,
  db,
  isValidUsername,
  logout,
  normalizeUsername,
  registerWithUsernamePassword,
} from './googleAuth';

export const FIRESTORE_QUOTA_UPGRADE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

export function isQuotaExceededError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    code === 'resource-exhausted' ||
    msg.includes('resource-exhausted') ||
    msg.includes('Quota exceeded') ||
    msg.includes('Quota limit exceeded') ||
    msg.includes('Free daily')
  );
}

export function formatFirestoreUserError(
  error: unknown,
  fallback = 'Terjadi kesalahan saat menyimpan ke database.'
): string {
  if (isQuotaExceededError(error)) {
    return 'Kuota tulis harian gratis Firebase Firestore hari ini sudah habis. Kuota akan otomatis direset pada tengah malam waktu Pasifik (~15.00 WIB). Data tetap tersimpan secara lokal di perangkat Anda.';
  }
  const raw = error instanceof Error ? error.message : String(error || '');
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed.error) {
        if (isQuotaExceededError(parsed.error)) {
          return 'Kuota tulis harian gratis Firebase Firestore hari ini sudah habis. Kuota akan otomatis direset pada tengah malam waktu Pasifik (~15.00 WIB).';
        }
        return parsed.error;
      }
    } catch {
      // Ignore JSON parse errors
    }
  }
  return raw || fallback;
}

export {
  MIN_USERNAME_LENGTH,
  MAX_USERNAME_LENGTH,
  USERNAME_PATTERN,
  isValidUsername,
  normalizeUsername,
};

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const DOC_ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const WHATSAPP_PATTERN = /^[0-9]{9,20}$/;
export const MAX_DISPLAY_NAME_LENGTH = 100;
export const MAX_NOTE_LENGTH = 240;
export const MAX_WHATSAPP_LENGTH = 20;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    username?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      username: authEmailToUsername(auth.currentUser?.email),
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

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
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AccessRequestRecord {
  id: string;
  uid: string;
  username: string;
  memberName: string;
  whatsapp: string;
  note: string;
  status: AccessRequestStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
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

function clampString(value: string | null | undefined, maxLen: number): string {
  return (value || '').trim().slice(0, maxLen);
}

function getValidatedActorUsername(user: User): string {
  const username = authEmailToUsername(user.email);
  if (!isValidUsername(username)) {
    throw new Error('Identitas username akun Anda tidak valid.');
  }
  return username;
}

function mapAllowedDoc(id: string, data: Record<string, unknown>): AllowedUserRecord {
  return {
    id,
    uid: String(data.uid || id),
    username: String(data.username || ''),
    displayName: String(data.displayName || ''),
    whatsapp: String(data.whatsapp || ''),
    memberId: String(data.memberId || ''),
    role: data.role === 'admin' ? 'admin' : 'member',
    aktif: Boolean(data.aktif),
    note: String(data.note || ''),
    addedByUid: String(data.addedByUid || ''),
    addedByUsername: String(data.addedByUsername || ''),
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

function mapRequestDoc(id: string, data: Record<string, unknown>): AccessRequestRecord {
  const status =
    data.status === 'approved'
      ? 'approved'
      : data.status === 'rejected'
        ? 'rejected'
        : 'pending';
  return {
    id,
    uid: String(data.uid || id),
    username: String(data.username || ''),
    memberName: String(data.memberName || ''),
    whatsapp: String(data.whatsapp || ''),
    note: String(data.note || ''),
    status,
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

export function subscribeUserAccessState(
  user: User,
  onState: (state: UserAccessState) => void,
  onError: (err: Error) => void
): () => void {
  let bootstrapLoaded = false;
  let allowedLoaded = false;
  let requestLoaded = false;

  let bootstrapClaimed = false;
  let primaryAdminUid: string | null = null;
  let allowedRecord: AllowedUserRecord | null = null;
  let requestRecord: AccessRequestRecord | null = null;

  const emit = () => {
    if (!bootstrapLoaded || !allowedLoaded || !requestLoaded) return;

    if (allowedRecord) {
      if (allowedRecord.aktif) {
        onState({
          status: 'approved',
          role: allowedRecord.role,
          allowedRecord,
          requestRecord,
          bootstrapClaimed,
          primaryAdminUid,
        });
      } else {
        onState({
          status: 'revoked',
          role: null,
          allowedRecord,
          requestRecord,
          bootstrapClaimed,
          primaryAdminUid,
        });
      }
      return;
    }

    if (requestRecord?.status === 'rejected') {
      onState({
        status: 'rejected',
        role: null,
        allowedRecord: null,
        requestRecord,
        bootstrapClaimed,
        primaryAdminUid,
      });
      return;
    }

    onState({
      status: 'pending',
      role: null,
      allowedRecord: null,
      requestRecord,
      bootstrapClaimed,
      primaryAdminUid,
    });
  };

  const bootstrapPath = 'system_config/bootstrap';
  const unsubBootstrap = onSnapshot(
    doc(db, 'system_config', 'bootstrap'),
    (snap) => {
      bootstrapLoaded = true;
      if (snap.exists()) {
        const data = snap.data();
        bootstrapClaimed = Boolean(data.claimed);
        primaryAdminUid = data.adminUid ? String(data.adminUid) : null;
      } else {
        bootstrapClaimed = false;
        primaryAdminUid = null;
      }
      emit();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, bootstrapPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const allowedPath = `allowed_users/${user.uid}`;
  const unsubAllowed = onSnapshot(
    doc(db, 'allowed_users', user.uid),
    (snap) => {
      allowedLoaded = true;
      allowedRecord = snap.exists()
        ? mapAllowedDoc(snap.id, snap.data() as Record<string, unknown>)
        : null;
      emit();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, allowedPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const reqPath = `access_requests/${user.uid}`;
  const unsubReq = onSnapshot(
    doc(db, 'access_requests', user.uid),
    (snap) => {
      requestLoaded = true;
      requestRecord = snap.exists()
        ? mapRequestDoc(snap.id, snap.data() as Record<string, unknown>)
        : null;
      emit();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, reqPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  return () => {
    unsubBootstrap();
    unsubAllowed();
    unsubReq();
  };
}

export async function claimFirstAdminAccount(
  user: User,
  payload: { displayName: string; whatsapp?: string }
): Promise<void> {
  const username = getValidatedActorUsername(user);
  const bootstrapRef = doc(db, 'system_config', 'bootstrap');
  const allowedRef = doc(db, 'allowed_users', user.uid);

  try {
    const existingBootstrap = await getDoc(bootstrapRef);
    if (existingBootstrap.exists()) {
      throw new Error('Admin Utama sudah ditetapkan sebelumnya.');
    }

    const cleanName = clampString(payload.displayName || username, MAX_DISPLAY_NAME_LENGTH);
    const cleanWa = payload.whatsapp ? normalizeWhatsappNumber(payload.whatsapp) : '';

    const batch = writeBatch(db);
    batch.set(bootstrapRef, {
      claimed: true,
      adminUid: user.uid,
      adminUsername: username,
      claimedAt: serverTimestamp(),
    });
    batch.set(allowedRef, {
      uid: user.uid,
      username,
      displayName: cleanName || username,
      whatsapp: cleanWa,
      memberId: '',
      role: 'admin',
      aktif: true,
      note: 'Admin Utama pertama sistem',
      addedByUid: user.uid,
      addedByUsername: username,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('sudah ditetapkan')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'system_config/bootstrap');
  }
}

export async function registerPendingAccount(payload: {
  username: string;
  password: string;
  memberName: string;
  whatsapp: string;
  note?: string;
}): Promise<{
  username: string;
  canClaimAdmin: boolean;
}> {
  const normUsername = normalizeUsername(payload.username);
  if (!isValidUsername(normUsername)) {
    throw new Error(
      'Username harus 3–32 karakter (huruf kecil, angka, titik, underscore, atau tanda hubung, diawali huruf/angka).'
    );
  }
  if (payload.password.length < 6) {
    throw new Error('Password minimal 6 karakter.');
  }
  const cleanName = clampString(payload.memberName, MAX_DISPLAY_NAME_LENGTH);
  if (cleanName.length < 2) {
    throw new Error('Nama lengkap wajib diisi minimal 2 karakter.');
  }
  const cleanWa = normalizeWhatsappNumber(payload.whatsapp);
  if (!WHATSAPP_PATTERN.test(cleanWa)) {
    throw new Error('Nomor WhatsApp wajib diisi minimal 9 digit angka.');
  }

  const user = await registerWithUsernamePassword(normUsername, payload.password);
  const reqPath = `access_requests/${user.uid}`;

  try {
    await setDoc(doc(db, 'access_requests', user.uid), {
      uid: user.uid,
      username: normUsername,
      memberName: cleanName,
      whatsapp: cleanWa,
      note: clampString(payload.note, MAX_NOTE_LENGTH),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const bootstrapSnap = await getDoc(doc(db, 'system_config', 'bootstrap'));
    const canClaimAdmin = !bootstrapSnap.exists();

    if (!canClaimAdmin) {
      // Standard registration flow: sign out and wait for admin approval before login
      await logout();
    }

    return {
      username: normUsername,
      canClaimAdmin,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, reqPath);
  }
}

export function subscribeAdminAccessCollections(
  onAllowedUsers: (items: AllowedUserRecord[]) => void,
  onAccessRequests: (items: AccessRequestRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const allowedPath = 'allowed_users';
  const requestsPath = 'access_requests';

  const unsubAllowed = onSnapshot(
    query(collection(db, allowedPath), orderBy('updatedAt', 'desc'), limit(200)),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapAllowedDoc(d.id, d.data() as Record<string, unknown>)
      );
      onAllowedUsers(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, allowedPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubRequests = onSnapshot(
    query(collection(db, requestsPath), orderBy('updatedAt', 'desc'), limit(200)),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapRequestDoc(d.id, d.data() as Record<string, unknown>)
      );
      onAccessRequests(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, requestsPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  return () => {
    unsubAllowed();
    unsubRequests();
  };
}

export async function addOrUpdateAllowedUser(
  adminUser: User,
  payload: {
    uid: string;
    username: string;
    displayName: string;
    whatsapp?: string;
    memberId?: string;
    role: AccessRole;
    aktif: boolean;
    note: string;
    primaryAdminUid?: string | null;
  }
): Promise<void> {
  const adminUsername = getValidatedActorUsername(adminUser);
  const normUsername = normalizeUsername(payload.username);
  if (!isValidUsername(normUsername)) {
    throw new Error('Format username tidak valid.');
  }
  if (!DOC_ID_PATTERN.test(payload.uid) || payload.uid.length > 128) {
    throw new Error('UID pengguna tidak valid.');
  }

  const normalizedWa = payload.whatsapp ? normalizeWhatsappNumber(payload.whatsapp) : '';
  const path = `allowed_users/${payload.uid}`;
  const ref = doc(db, 'allowed_users', payload.uid);

  try {
    const existing = await getDoc(ref);
    const isPrimary = Boolean(payload.primaryAdminUid && payload.uid === payload.primaryAdminUid);
    const safeRole: AccessRole = isPrimary ? 'admin' : payload.role;
    const safeAktif = isPrimary ? true : payload.aktif;

    if (existing.exists()) {
      const prev = existing.data();
      await updateDoc(ref, {
        displayName: clampString(payload.displayName, MAX_DISPLAY_NAME_LENGTH),
        whatsapp: normalizedWa || String(prev.whatsapp || ''),
        memberId: clampString(payload.memberId ?? String(prev.memberId || ''), 128),
        role: safeRole,
        aktif: safeAktif,
        note: clampString(payload.note, MAX_NOTE_LENGTH),
        addedByUid: adminUser.uid,
        addedByUsername: adminUsername,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: payload.uid,
        username: normUsername,
        displayName: clampString(payload.displayName, MAX_DISPLAY_NAME_LENGTH),
        whatsapp: normalizedWa,
        memberId: clampString(payload.memberId || '', 128),
        role: safeRole,
        aktif: safeAktif,
        note: clampString(payload.note, MAX_NOTE_LENGTH),
        addedByUid: adminUser.uid,
        addedByUsername: adminUsername,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function patchAllowedUser(
  adminUser: User,
  userId: string,
  patch: {
    role?: AccessRole;
    aktif?: boolean;
    displayName?: string;
    whatsapp?: string;
    memberId?: string;
    note?: string;
  },
  primaryAdminUid?: string | null
): Promise<void> {
  const adminUsername = getValidatedActorUsername(adminUser);
  const path = `allowed_users/${userId}`;
  const isPrimary = Boolean(primaryAdminUid && userId === primaryAdminUid);

  const updateBody: Record<string, unknown> = {
    addedByUid: adminUser.uid,
    addedByUsername: adminUsername,
    updatedAt: serverTimestamp(),
  };

  if (patch.displayName !== undefined) {
    updateBody.displayName = clampString(patch.displayName, MAX_DISPLAY_NAME_LENGTH);
  }
  if (patch.whatsapp !== undefined) {
    updateBody.whatsapp = normalizeWhatsappNumber(patch.whatsapp);
  }
  if (patch.memberId !== undefined) {
    updateBody.memberId = clampString(patch.memberId, 128);
  }
  if (patch.note !== undefined) {
    updateBody.note = clampString(patch.note, MAX_NOTE_LENGTH);
  }
  if (patch.role !== undefined) {
    updateBody.role = isPrimary ? 'admin' : patch.role;
  }
  if (patch.aktif !== undefined) {
    updateBody.aktif = isPrimary ? true : patch.aktif;
  }

  try {
    await updateDoc(doc(db, 'allowed_users', userId), updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeAllowedUser(
  userId: string,
  primaryAdminUid?: string | null
): Promise<void> {
  if (primaryAdminUid && userId === primaryAdminUid) {
    throw new Error('Admin utama sistem tidak dapat dihapus.');
  }
  const path = `allowed_users/${userId}`;
  try {
    await deleteDoc(doc(db, 'allowed_users', userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitAccessRequest(
  user: User,
  payload: {
    memberName: string;
    whatsapp: string;
    note: string;
  }
): Promise<void> {
  const username = getValidatedActorUsername(user);
  const cleanName = clampString(payload.memberName, MAX_DISPLAY_NAME_LENGTH);
  const cleanWa = normalizeWhatsappNumber(payload.whatsapp);
  if (cleanName.length < 2) {
    throw new Error('Nama lengkap wajib diisi minimal 2 karakter.');
  }
  if (!WHATSAPP_PATTERN.test(cleanWa)) {
    throw new Error('Nomor WhatsApp wajib diisi minimal 9 digit angka.');
  }

  const path = `access_requests/${user.uid}`;
  const ref = doc(db, 'access_requests', user.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const currentStatus = snap.data().status;
      if (currentStatus !== 'pending') {
        throw new Error('Pendaftaran Anda sudah diproses oleh admin.');
      }
      await updateDoc(ref, {
        memberName: cleanName,
        whatsapp: cleanWa,
        note: clampString(payload.note, MAX_NOTE_LENGTH),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: user.uid,
        username,
        memberName: cleanName,
        whatsapp: cleanWa,
        note: clampString(payload.note, MAX_NOTE_LENGTH),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('sudah diproses') ||
        error.message.includes('wajib diisi'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resolveAccessRequest(
  adminUser: User,
  request: AccessRequestRecord,
  decision: 'approved' | 'rejected',
  role: AccessRole = 'member',
  adminNote?: string,
  linkedMemberId = '',
  primaryAdminUid?: string | null
): Promise<void> {
  const adminUsername = getValidatedActorUsername(adminUser);
  const normUsername = normalizeUsername(request.username);
  if (!isValidUsername(normUsername)) {
    throw new Error('Username pendaftar tidak valid.');
  }

  const reqRef = doc(db, 'access_requests', request.uid);
  const path = `access_requests/${request.uid}`;

  try {
    const batch = writeBatch(db);
    if (decision === 'approved') {
      const allowedRef = doc(db, 'allowed_users', request.uid);
      const existingAllowed = await getDoc(allowedRef);
      const isPrimary = Boolean(primaryAdminUid && request.uid === primaryAdminUid);
      const finalName = clampString(request.memberName || normUsername, MAX_DISPLAY_NAME_LENGTH);
      const finalWa = normalizeWhatsappNumber(request.whatsapp);

      if (existingAllowed.exists()) {
        batch.update(allowedRef, {
          displayName: finalName,
          whatsapp: finalWa,
          memberId: clampString(linkedMemberId, 128),
          role: isPrimary ? 'admin' : role,
          aktif: true,
          note: clampString(adminNote ?? request.note, MAX_NOTE_LENGTH),
          addedByUid: adminUser.uid,
          addedByUsername: adminUsername,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(allowedRef, {
          uid: request.uid,
          username: normUsername,
          displayName: finalName,
          whatsapp: finalWa,
          memberId: clampString(linkedMemberId, 128),
          role: isPrimary ? 'admin' : role,
          aktif: true,
          note: clampString(adminNote ?? request.note, MAX_NOTE_LENGTH),
          addedByUid: adminUser.uid,
          addedByUsername: adminUsername,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    batch.update(reqRef, {
      status: decision,
      note: clampString(adminNote ?? request.note, MAX_NOTE_LENGTH),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAccessRequest(uid: string): Promise<void> {
  const path = `access_requests/${uid}`;
  try {
    await deleteDoc(doc(db, 'access_requests', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
