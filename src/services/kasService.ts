import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { KasExpenseRecord } from '../types/arisan';
import {
  DOC_ID_PATTERN,
  OperationType,
  handleFirestoreError,
  isQuotaExceededError,
  normalizeUsername,
} from './accessControl';
import { authEmailToUsername, db } from './googleAuth';

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const MIN_KAS_KETERANGAN_LENGTH = 3;
export const MAX_KAS_KETERANGAN_LENGTH = 300;
export const MAX_KAS_NOMINAL = 1_000_000_000;
export const MAX_NOTA_DATA_URL_LENGTH = 200_000;
export const MAX_NOTA_FILENAME_LENGTH = 120;
export const MAX_CREATOR_NAME_LENGTH = 100;
export const DATE_YMD_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const NOTA_DATA_URL_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function getTodayYMD(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function formatDateYMD(ymd: string): string {
  if (!DATE_YMD_PATTERN.test(ymd)) return ymd || '-';
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

/**
 * Compresses an uploaded receipt photo client-side so it fits safely within
 * Firestore's document and rule constraints (<= 200 KB base64 data URL).
 */
export async function compressNotaImage(
  file: File
): Promise<{ dataUrl: string; fileName: string }> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('File nota harus berupa gambar (JPG, PNG, atau WEBP).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal membaca file gambar nota.'));
      image.src = objectUrl;
    });

    const attempts: Array<{ maxDim: number; quality: number }> = [
      { maxDim: 960, quality: 0.72 },
      { maxDim: 760, quality: 0.62 },
      { maxDim: 600, quality: 0.52 },
      { maxDim: 480, quality: 0.42 },
    ];

    for (const attempt of attempts) {
      const scale = Math.min(1, attempt.maxDim / Math.max(img.width, img.height, 1));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Browser tidak mendukung pemrosesan gambar nota.');
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (
        dataUrl.length <= MAX_NOTA_DATA_URL_LENGTH - 5_000 &&
        NOTA_DATA_URL_PATTERN.test(dataUrl)
      ) {
        const cleanName = (file.name || 'nota.jpg')
          .replace(/[^\w.\-\s]/g, '')
          .trim()
          .slice(0, MAX_NOTA_FILENAME_LENGTH);
        return {
          dataUrl,
          fileName: cleanName || 'nota.jpg',
        };
      }
    }

    throw new Error(
      'Ukuran gambar nota masih terlalu besar setelah dikompres. Pilih foto yang lebih ringan.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function subscribeKasExpenses(
  onLoaded: (items: KasExpenseRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'kas_expenses';
  const q = query(collection(db, path), orderBy('tanggal', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: KasExpenseRecord[] = snap.docs
        .map((docSnap) => {
          const data = docSnap.data();
          const createdTs = data.createdAt?.toDate ? data.createdAt.toDate() : null;
          const updatedTs = data.updatedAt?.toDate ? data.updatedAt.toDate() : null;
          return {
            id: String(data.id || docSnap.id),
            tanggal: String(data.tanggal || ''),
            nominal: Number(data.nominal || 0),
            keterangan: String(data.keterangan || ''),
            notaDataUrl: String(data.notaDataUrl || ''),
            notaFileName: String(data.notaFileName || ''),
            createdByUid: String(data.createdByUid || ''),
            createdByUsername: String(data.createdByUsername || ''),
            createdByName: String(data.createdByName || ''),
            createdAt: createdTs ? createdTs.toISOString() : undefined,
            updatedAt: updatedTs ? updatedTs.toISOString() : undefined,
          };
        })
        .sort((a, b) => {
          const dateCmp = b.tanggal.localeCompare(a.tanggal);
          if (dateCmp !== 0) return dateCmp;
          return (b.createdAt || '').localeCompare(a.createdAt || '');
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

export async function createKasExpense(
  adminUser: User,
  adminDisplayName: string,
  input: {
    tanggal: string;
    nominal: number;
    keterangan: string;
    notaDataUrl?: string;
    notaFileName?: string;
  }
): Promise<KasExpenseRecord> {
  if (!adminUser.uid || !DOC_ID_PATTERN.test(adminUser.uid)) {
    throw new Error('Sesi admin tidak valid.');
  }

  const tanggal = String(input.tanggal || '').trim();
  if (!DATE_YMD_PATTERN.test(tanggal)) {
    throw new Error('Tanggal penggunaan kas harus berformat YYYY-MM-DD.');
  }

  const nominal = Math.round(Number(input.nominal) || 0);
  if (nominal <= 0 || nominal > MAX_KAS_NOMINAL) {
    throw new Error('Nominal uang kas yang digunakan harus lebih dari Rp 0.');
  }

  const keterangan = String(input.keterangan || '')
    .trim()
    .slice(0, MAX_KAS_KETERANGAN_LENGTH);
  if (keterangan.length < MIN_KAS_KETERANGAN_LENGTH) {
    throw new Error(
      `Keterangan penggunaan uang kas wajib diisi minimal ${MIN_KAS_KETERANGAN_LENGTH} karakter.`
    );
  }

  const notaDataUrl = String(input.notaDataUrl || '').trim();
  const notaFileName = notaDataUrl
    ? String(input.notaFileName || 'nota.jpg')
        .trim()
        .slice(0, MAX_NOTA_FILENAME_LENGTH)
    : '';
  if (notaDataUrl) {
    if (
      notaDataUrl.length > MAX_NOTA_DATA_URL_LENGTH ||
      !NOTA_DATA_URL_PATTERN.test(notaDataUrl)
    ) {
      throw new Error('Format atau ukuran gambar nota tidak valid.');
    }
  }

  const expenseId = `kas_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const adminUsername = normalizeUsername(authEmailToUsername(adminUser.email) || 'admin');
  const creatorName = String(adminDisplayName || adminUsername)
    .trim()
    .slice(0, MAX_CREATOR_NAME_LENGTH);

  const payload = {
    id: expenseId,
    tanggal,
    nominal,
    keterangan,
    notaDataUrl,
    notaFileName,
    createdByUid: adminUser.uid,
    createdByUsername: adminUsername,
    createdByName: creatorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'kas_expenses', expenseId), payload);
    return {
      id: expenseId,
      tanggal,
      nominal,
      keterangan,
      notaDataUrl,
      notaFileName,
      createdByUid: adminUser.uid,
      createdByUsername: adminUsername,
      createdByName: creatorName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kas_expenses/${expenseId}`);
  }
}

export async function deleteKasExpense(expenseId: string): Promise<void> {
  if (!DOC_ID_PATTERN.test(expenseId)) {
    throw new Error('ID catatan uang kas tidak valid.');
  }
  try {
    await deleteDoc(doc(db, 'kas_expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kas_expenses/${expenseId}`);
  }
}

export async function clearAllKasExpenses(): Promise<void> {
  try {
    const snap = await getDocs(query(collection(db, 'kas_expenses'), limit(100)));
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'kas_expenses');
  }
}
