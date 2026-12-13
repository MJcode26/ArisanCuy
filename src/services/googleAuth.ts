import {
  FirebaseError,
  deleteApp,
  getApp,
  getApps,
  initializeApp,
} from 'firebase/app';
import {
  User,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 32;
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._\-]{2,31}$/;
export const SYNTHETIC_EMAIL_DOMAIN = 'kasarisan.app';

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'id';
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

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

export function usernameToAuthEmail(username: string): string {
  const norm = normalizeUsername(username);
  return `${norm}@${SYNTHETIC_EMAIL_DOMAIN}`;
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

export function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function getFirebaseErrorCode(error: unknown): string {
  if (error instanceof FirebaseError) {
    return error.code;
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  const msg = error instanceof Error ? error.message : String(error || '');
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  return match ? match[1] : '';
}

export function formatFirebaseAuthError(error: unknown): string {
  const code = getFirebaseErrorCode(error);
  const raw = error instanceof Error ? error.message : String(error || '');
  const suffix = code ? ` [${code}]` : '';

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-login-credentials'
  ) {
    return 'Username atau password salah. Pastikan akun Anda sudah terdaftar dan password sesuai.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Username ini sudah digunakan. Silakan masuk dengan username tersebut atau gunakan username lain.';
  }
  if (code === 'auth/weak-password') {
    return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format username tidak valid. Gunakan 3–32 karakter huruf kecil, angka, titik (.), garis bawah (_), atau tanda hubung (-).';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan login yang gagal. Silakan tunggu beberapa saat sebelum mencoba lagi.';
  }
  if (code === 'auth/user-disabled') {
    return 'Akun ini dinonaktifkan pada sistem.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah saat menghubungi server autentikasi. Periksa jaringan Anda lalu coba lagi.';
  }
  if (code === 'auth/operation-not-allowed') {
    return `Metode login username/password belum aktif di Firebase Authentication.${suffix}`;
  }
  return raw || 'Terjadi kesalahan autentikasi.';
}

// Startup Firestore connection check per Firebase integration specification
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const subscribeAuthSession = (
  onChange: (user: User | null) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    onChange(user);
  });
};

export async function signInWithUsernamePassword(
  username: string,
  password: string
): Promise<User> {
  const norm = normalizeUsername(username);
  if (!isValidUsername(norm)) {
    throw new Error(
      'Username harus 3–32 karakter (huruf kecil, angka, titik, underscore, atau tanda hubung, diawali huruf/angka).'
    );
  }
  if (!password) {
    throw new Error('Password wajib diisi.');
  }
  const email = usernameToAuthEmail(norm);
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function registerWithUsernamePassword(
  username: string,
  password: string
): Promise<User> {
  const norm = normalizeUsername(username);
  if (!isValidUsername(norm)) {
    throw new Error(
      'Username harus 3–32 karakter (huruf kecil, angka, titik, underscore, atau tanda hubung, diawali huruf/angka).'
    );
  }
  if (password.length < 6) {
    throw new Error('Password minimal 6 karakter.');
  }
  const email = usernameToAuthEmail(norm);
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function createMemberAuthAccountAsAdmin(
  username: string,
  password: string
): Promise<{ uid: string; username: string }> {
  const norm = normalizeUsername(username);
  if (!isValidUsername(norm)) {
    throw new Error(
      'Username harus 3–32 karakter (huruf kecil, angka, titik, underscore, atau tanda hubung, diawali huruf/angka).'
    );
  }
  if (password.length < 6) {
    throw new Error('Password minimal 6 karakter.');
  }
  const email = usernameToAuthEmail(norm);
  const helperName = `admin_helper_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const helperApp = initializeApp(firebaseConfig, helperName);
  const helperAuth = getAuth(helperApp);
  try {
    const cred = await createUserWithEmailAndPassword(helperAuth, email, password);
    const uid = cred.user.uid;
    await signOut(helperAuth);
    return { uid, username: norm };
  } finally {
    await deleteApp(helperApp).catch(() => undefined);
  }
}

export const logout = async (): Promise<void> => {
  await signOut(auth);
};
