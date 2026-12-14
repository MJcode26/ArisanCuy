import React, { useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  FileImage,
  PlusCircle,
  Search,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  ArisanConfig,
  ConfirmDialogState,
  KasExpenseRecord,
  MonthlyKasSummary,
} from '../types/arisan';
import { formatDateTimeID, formatRupiah } from '../data/initialArisan';
import {
  MAX_KAS_KETERANGAN_LENGTH,
  MIN_KAS_KETERANGAN_LENGTH,
  compressNotaImage,
  createKasExpense,
  deleteKasExpense,
  formatDateYMD,
  getTodayYMD,
} from '../services/kasService';
import { formatFirestoreUserError, isQuotaExceededError } from '../services/accessControl';
import { safeRecordActivityLog } from '../services/activityLog';

export interface PendingKasPeriodInfo {
  id: string;
  periodeKe: number;
  bulanLabel: string;
  jatuhTempo: string;
}

interface KasPanelProps {
  adminUser: User;
  adminDisplayName: string;
  config: ArisanConfig;
  monthlyKas: MonthlyKasSummary[];
  cumulativeKasMasuk: number;
  expenses: KasExpenseRecord[];
  pendingPeriods?: PendingKasPeriodInfo[];
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
  onCloseConfirm: () => void;
  onToast: (msg: string) => void;
  onQuotaExceeded?: () => void;
}

export const KasPanel: React.FC<KasPanelProps> = ({
  adminUser,
  adminDisplayName,
  config,
  monthlyKas,
  cumulativeKasMasuk,
  expenses,
  pendingPeriods = [],
  onRequestConfirm,
  onCloseConfirm,
  onToast,
  onQuotaExceeded,
}) => {
  const [nominalInput, setNominalInput] = useState('');
  const [tanggal, setTanggal] = useState(() => getTodayYMD());
  const [keterangan, setKeterangan] = useState('');
  const [notaDataUrl, setNotaDataUrl] = useState('');
  const [notaFileName, setNotaFileName] = useState('');
  const [compressingNota, setCompressingNota] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchExpense, setSearchExpense] = useState('');
  const [previewNota, setPreviewNota] = useState<KasExpenseRecord | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const totalKasKeluar = useMemo(
    () => expenses.reduce((sum, item) => sum + item.nominal, 0),
    [expenses]
  );
  const sisaSaldoKas = cumulativeKasMasuk - totalKasKeluar;

  const filteredExpenses = useMemo(() => {
    const q = searchExpense.trim().toLowerCase();
    if (!q) return expenses;
    return expenses.filter(
      (item) =>
        item.keterangan.toLowerCase().includes(q) ||
        item.createdByName.toLowerCase().includes(q) ||
        item.tanggal.includes(q)
    );
  }, [expenses, searchExpense]);

  const handleNotaFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setCompressingNota(true);
    try {
      const compressed = await compressNotaImage(file);
      setNotaDataUrl(compressed.dataUrl);
      setNotaFileName(compressed.fileName);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal memproses file gambar nota.'
      );
      setNotaDataUrl('');
      setNotaFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setCompressingNota(false);
    }
  };

  const handleClearNota = () => {
    setNotaDataUrl('');
    setNotaFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedNominal = Math.round(Number(nominalInput.replace(/[^0-9]/g, '')) || 0);
    const cleanKeterangan = keterangan.trim();

    if (parsedNominal <= 0) {
      setFormError('Nominal uang kas yang digunakan harus lebih dari Rp 0.');
      return;
    }
    if (parsedNominal > sisaSaldoKas) {
      setFormError(
        `Nominal melebihi sisa saldo uang kas tersedia (${formatRupiah(Math.max(0, sisaSaldoKas))}).`
      );
      return;
    }
    if (cleanKeterangan.length < MIN_KAS_KETERANGAN_LENGTH) {
      setFormError(
        `Keterangan wajib diisi minimal ${MIN_KAS_KETERANGAN_LENGTH} karakter untuk menjelaskan keperluan penggunaan uang kas.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await createKasExpense(adminUser, adminDisplayName, {
        tanggal,
        nominal: parsedNominal,
        keterangan: cleanKeterangan,
        notaDataUrl,
        notaFileName,
      });
      void safeRecordActivityLog(
        adminUser,
        {
          action: 'create',
          targetType: 'kas',
          summary: `Menggunakan uang kas ${formatRupiah(parsedNominal)} (${cleanKeterangan})`,
          actorName: adminDisplayName,
          actorRole: 'admin',
        },
        onQuotaExceeded
      );
      setNominalInput('');
      setKeterangan('');
      setTanggal(getTodayYMD());
      handleClearNota();
      onToast(
        `Penggunaan uang kas sebesar ${formatRupiah(parsedNominal)} berhasil dicatat.`
      );
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onQuotaExceeded?.();
      }
      const msg = formatFirestoreUserError(err, 'Gagal mencatat penggunaan uang kas.');
      setFormError(msg);
      onToast(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestDeleteExpense = (expense: KasExpenseRecord) => {
    onRequestConfirm({
      open: true,
      title: 'Hapus Catatan Penggunaan Uang Kas?',
      description:
        'Catatan pengeluaran ini akan dihapus permanen dan saldo uang kas akan otomatis disesuaikan kembali.',
      details: [
        `Tanggal: ${formatDateYMD(expense.tanggal)}`,
        `Nominal: ${formatRupiah(expense.nominal)}`,
        `Keterangan: ${expense.keterangan}`,
      ],
      confirmLabel: 'Ya, Hapus Catatan',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteKasExpense(expense.id);
          void safeRecordActivityLog(
            adminUser,
            {
              action: 'delete',
              targetType: 'kas',
              summary: `Menghapus catatan pengeluaran kas ${formatRupiah(expense.nominal)} (${expense.keterangan})`,
              actorName: adminDisplayName,
              actorRole: 'admin',
            },
            onQuotaExceeded
          );
          onToast('Catatan penggunaan uang kas berhasil dihapus.');
        } catch (err) {
          if (isQuotaExceededError(err)) {
            onQuotaExceeded?.();
          }
          onToast(formatFirestoreUserError(err, 'Gagal menghapus catatan uang kas.'));
        } finally {
          onCloseConfirm();
        }
      },
    });
  };

  const numericPreview = Math.round(Number(nominalInput.replace(/[^0-9]/g, '')) || 0);

  return (
    <div className="space-y-6">
      {/* 4-Column Kas Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Sisa Saldo Uang Kas
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              sisaSaldoKas > 0 ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {formatRupiah(sisaSaldoKas)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Pemasukan dikurangi pengeluaran kas
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Pemasukan Kas
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(cumulativeKasMasuk)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Dari {monthlyKas.length} periode melewati batas waktu
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Uang Kas Digunakan
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {formatRupiah(totalKasKeluar)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {expenses.length} transaksi tercatat
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Tarif Iuran Kas Aktif
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(config.kasAnggota)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Host: {formatRupiah(config.kasTuanRumah)} / bulan
          </div>
        </div>
      </div>

      {pendingPeriods.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-4 text-xs text-amber-900">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="space-y-1">
            <div className="font-semibold">
              Periode aktif / belum melewati batas waktu belum ditambahkan ke Uang Kas
            </div>
            <p className="text-amber-800">
              Pemasukan uang kas baru akan otomatis masuk setelah melewati tanggal &amp; jam jatuh tempo yang ditentukan:
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 font-mono text-[11px] font-medium text-amber-900 tabular-nums">
              {pendingPeriods.map((p) => (
                <span key={p.id}>
                  Bulan {p.periodeKe} ({p.bulanLabel}) · Batas {formatDateTimeID(p.jatuhTempo)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Admin-Only Form: Catat Penggunaan Uang Kas */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Catat Penggunaan Uang Kas (Khusus Admin)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Gunakan saldo uang kas untuk keperluan grup. Keterangan wajib diisi agar
              semua anggota dapat memantau transparansi pengeluaran.
            </p>
          </div>
          <div className="font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap shrink-0">
            Saldo tersedia: {formatRupiah(Math.max(0, sisaSaldoKas))}
          </div>
        </div>

        <form onSubmit={handleSubmitExpense} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nominal Uang Kas Digunakan (Rp) <span className="text-red-600">*</span>
              </label>
              <input
                type="number"
                min={1}
                step={500}
                required
                value={nominalInput}
                onChange={(e) => {
                  setNominalInput(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Contoh: 50000"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
              {numericPreview > 0 && (
                <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                  Terbaca: {formatRupiah(numericPreview)}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tanggal Penggunaan <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Keterangan Penggunaan untuk Apa <span className="text-red-600">*</span>
              </label>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {keterangan.length}/{MAX_KAS_KETERANGAN_LENGTH}
              </span>
            </div>
            <textarea
              required
              rows={3}
              minLength={MIN_KAS_KETERANGAN_LENGTH}
              maxLength={MAX_KAS_KETERANGAN_LENGTH}
              value={keterangan}
              onChange={(e) => {
                setKeterangan(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Contoh: Beli konsumsi arisan bulan ini, fotokopi undangan, atau santunan anggota"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Upload Foto Nota / Bukti Pembayaran{' '}
              <span className="font-normal text-slate-500">(Opsional)</span>
            </label>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0">
                <Upload className="h-3.5 w-3.5 text-emerald-700" />
                <span>
                  {compressingNota
                    ? 'Memproses Gambar...'
                    : notaDataUrl
                      ? 'Ganti Foto Nota'
                      : 'Pilih Foto Nota (Opsional)'}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleNotaFileChange}
                  className="hidden"
                />
              </label>

              {notaDataUrl ? (
                <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <img
                    src={notaDataUrl}
                    alt="Pratinjau nota kas"
                    className="h-10 w-10 rounded object-cover border border-slate-200"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-slate-800">
                      {notaFileName || 'nota.jpg'}
                    </div>
                    <div className="text-[11px] text-emerald-700">
                      Siap dilampirkan
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearNota}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-red-700"
                    aria-label="Hapus nota terpilih"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-500">
                  Boleh dikosongkan jika tidak ada nota fisik. Format JPG/PNG/WEBP otomatis
                  dikompres ringan.
                </span>
              )}
            </div>
          </div>

          {formError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex items-center justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={submitting || compressingNota || sisaSaldoKas <= 0}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <PlusCircle className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Menyimpan...'
                  : sisaSaldoKas <= 0
                    ? 'Saldo Uang Kas Kosong'
                    : 'Gunakan Uang Kas'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Riwayat Pengeluaran Uang Kas */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ArrowUpCircle className="h-4 w-4 text-amber-700" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Riwayat Pengeluaran Uang Kas ({filteredExpenses.length})
              </h2>
              <p className="text-xs text-slate-500">
                Seluruh penggunaan uang kas beserta keterangan dan nota opsional yang
                juga dapat dilihat oleh anggota.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchExpense}
              onChange={(e) => setSearchExpense(e.target.value)}
              placeholder="Cari keterangan pengeluaran..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Tanggal</th>
                <th className="px-4 py-3">Keterangan Penggunaan</th>
                <th className="px-4 py-3">Dicatat Oleh</th>
                <th className="px-4 py-3">Nota</th>
                <th className="px-4 py-3 text-right">Nominal Keluar</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-sm text-slate-500">
                    {expenses.length === 0
                      ? 'Belum ada catatan pengeluaran uang kas.'
                      : 'Tidak ada pengeluaran yang cocok dengan kata kunci pencarian.'}
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {formatDateYMD(item.tanggal)}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-slate-900">
                      {item.keterangan}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      {item.createdByName || `@${item.createdByUsername}`}
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      {item.notaDataUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewNota(item)}
                          className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                        >
                          <FileImage className="h-3.5 w-3.5" />
                          <span>Lihat Nota</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">Tanpa nota</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-amber-700 whitespace-nowrap tabular-nums">
                      -{formatRupiah(item.nominal)}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleRequestDeleteExpense(item)}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Riwayat Pemasukan Uang Kas Setiap Bulan */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
          <ArrowDownCircle className="h-4 w-4 text-emerald-700" />
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Riwayat Pemasukan Uang Kas Setiap Bulan ({monthlyKas.length})
            </h2>
            <p className="text-xs text-slate-500">
              Rekap pemasukan dari iuran kas anggota yang sudah lunas dan potongan kas
              tuan rumah untuk periode yang sudah melewati batas waktu jatuh tempo.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Periode</th>
                <th className="px-4 py-3">Tuan Rumah</th>
                <th className="px-4 py-3 text-right">Kas Anggota Masuk</th>
                <th className="px-4 py-3 text-right">Kas Tuan Rumah</th>
                <th className="px-6 py-3 text-right">Total Pemasukan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlyKas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500">
                    Belum ada periode yang melewati batas waktu jatuh tempo untuk ditambahkan ke Uang Kas.
                  </td>
                </tr>
              ) : (
                monthlyKas.map((item) => (
                  <tr key={item.periodId} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 text-xs font-semibold text-slate-900">
                      Bulan {item.periodeKe} — {item.bulanLabel}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {item.tuanRumahNama}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {formatRupiah(item.kasAnggotaPaid)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {formatRupiah(item.kasTuanRumah)}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono text-xs font-bold text-emerald-700 tabular-nums">
                      +{formatRupiah(item.totalKasMasuk)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Pratinjau Foto Nota */}
      {previewNota && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="min-w-0">
                <h3 className="truncate font-display text-sm font-bold text-slate-900">
                  Bukti Nota Penggunaan Kas
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatDateYMD(previewNota.tanggal)} ·{' '}
                  {formatRupiah(previewNota.nominal)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewNota(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Tutup pratinjau nota"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <p className="text-xs text-slate-700">{previewNota.keterangan}</p>
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                <img
                  src={previewNota.notaDataUrl}
                  alt={`Nota ${previewNota.keterangan}`}
                  className="max-h-[60vh] w-full object-contain"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <a
                  href={previewNota.notaDataUrl}
                  download={previewNota.notaFileName || `nota-${previewNota.tanggal}.jpg`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Wallet className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Unduh Gambar Nota</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewNota(null)}
                  className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
