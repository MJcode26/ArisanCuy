import { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { ActivityLogAction, ActivityLogRecord } from '../types/arisan';
import {
  DOC_ID_PATTERN,
  OperationType,
  handleFirestoreError,
  isQuotaExceededError,
  isValidUsername,
  normalizeUsername,
} from './accessControl';
import { authEmailToUsername, db } from './googleAuth';

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const MIN_LOG_SUMMARY_LENGTH = 3;
export const MAX_LOG_SUMMARY_LENGTH = 300;
export const MAX_LOG_TARGET_LENGTH = 40;
export const MAX_LOG_ACTOR_NAME_LENGTH = 100;
export const TARGET_TYPE_PATTERN = /^[a-z_]+$/;

const SESSION_LOGIN_LOG_PREFIX = 'kasarisan_login_logged_v1_';

export function hasSessionLoginLogged(uid: string): boolean {
  try {
    return sessionStorage.getItem(`${SESSION_LOGIN_LOG_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markSessionLoginLogged(uid: string): void {
  try {
    sessionStorage.setItem(`${SESSION_LOGIN_LOG_PREFIX}${uid}`, '1');
  } catch {
    // Ignore storage errors
  }
}

export function clearSessionLoginLogged(uid?: string): void {
  try {
    if (uid) {
      sessionStorage.removeItem(`${SESSION_LOGIN_LOG_PREFIX}${uid}`);
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(SESSION_LOGIN_LOG_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

export function formatLogTimestampID(isoStr?: string): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(d);
}

export async function recordActivityLog(
  user: User,
  input: {
    action: ActivityLogAction;
    targetType: string;
    summary: string;
    actorName?: string;
    actorRole: 'admin' | 'member';
  }
): Promise<void> {
  if (!user.uid || !DOC_ID_PATTERN.test(user.uid)) {
    return;
  }

  const rawUsername = authEmailToUsername(user.email);
  const actorUsername = normalizeUsername(rawUsername);
  if (!isValidUsername(actorUsername)) {
    return;
  }

  const rawTarget = String(input.targetType || 'umum')
    .trim()
    .toLowerCase()
    .replace(/[^a-z_]/g, '_')
    .slice(0, MAX_LOG_TARGET_LENGTH);
  const targetType = TARGET_TYPE_PATTERN.test(rawTarget) ? rawTarget : 'umum';

  let summary = String(input.summary || '').trim().slice(0, MAX_LOG_SUMMARY_LENGTH);
  if (summary.length < MIN_LOG_SUMMARY_LENGTH) {
    summary = `${input.action} ${targetType}`.slice(0, MAX_LOG_SUMMARY_LENGTH);
  }

  const actorName = String(input.actorName || actorUsername)
    .trim()
    .slice(0, MAX_LOG_ACTOR_NAME_LENGTH);

  const actorRole: 'admin' | 'member' =
    input.actorRole === 'admin' ? 'admin' : 'member';

  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `activity_logs/${logId}`;

  try {
    await setDoc(doc(db, 'activity_logs', logId), {
      id: logId,
      action: input.action,
      targetType,
      summary,
      actorUid: user.uid,
      actorUsername,
      actorName,
      actorRole,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function safeRecordActivityLog(
  user: User | null | undefined,
  input: {
    action: ActivityLogAction;
    targetType: string;
    summary: string;
    actorName?: string;
    actorRole: 'admin' | 'member';
  },
  onQuotaExceeded?: () => void
): Promise<void> {
  if (!user) return;
  try {
    await recordActivityLog(user, input);
  } catch (err) {
    if (isQuotaExceededError(err)) {
      onQuotaExceeded?.();
    }
    // Audit logging must not disrupt the primary user operation
  }
}

export function subscribeActivityLogs(
  onLoaded: (items: ActivityLogRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'activity_logs';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));

  return onSnapshot(
    q,
    (snap) => {
      const list: ActivityLogRecord[] = snap.docs.map((docSnap) => {
        const data = docSnap.data();
        const createdTs = data.createdAt?.toDate ? data.createdAt.toDate() : null;
        return {
          id: String(data.id || docSnap.id),
          action:
            data.action === 'login' ||
            data.action === 'create' ||
            data.action === 'edit' ||
            data.action === 'delete'
              ? data.action
              : 'edit',
          targetType: String(data.targetType || 'umum'),
          summary: String(data.summary || ''),
          actorUid: String(data.actorUid || ''),
          actorUsername: String(data.actorUsername || ''),
          actorName: String(data.actorName || ''),
          actorRole: data.actorRole === 'admin' ? 'admin' : 'member',
          createdAt: createdTs ? createdTs.toISOString() : undefined,
        };
      });
      onLoaded(list);
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
