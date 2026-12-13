import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowRightLeft,
  ArrowUpCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileImage,
  Home,
  Phone,
  Search,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  ArisanPublicDirectoryData,
  KasExpenseRecord,
  MemberPersonalLedgerData,
} from '../types/arisan';
import {
  formatDateTimeID,
  formatRupiah,
  isPeriodDeadlinePassed,
} from '../data/initialArisan';
import { formatDateYMD } from '../services/kasService';

export type MemberPortalTab = 'kas' | 'members' | 'mulang_naro' | 'hosts';

interface MemberPortalPanelProps {
  activeTab: MemberPortalTab;
  username: string;
  directory: ArisanPublicDirectoryData | null;
  personalLedger: MemberPersonalLedgerData | null;
  kasExpenses?: KasExpenseRecord[];
}

export const MemberPortalPanel: React.FC<MemberPortalPanelProps> = ({
  activeTab,
  username,
  directory,
  personalLedger,
  kasExpenses = [],
}) => {
  const [searchMember, setSearchMember] = useState('');
  const [searchExpense, setSearchExpense] = useState('');
  const [previewNota, setPreviewNota] = useState<KasExpenseRecord | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const totalKasKeluar = useMemo(
    () => kasExpenses.reduce((sum, item) => sum + item.nominal, 0),
    [kasExpenses]
  );

  const hostInfoById = useMemo(() => {
    const map = new Map<string, ArisanPublicDirectoryData['periodsHostInfo'][number]>();
    for (const h of directory?.periodsHostInfo || []) {
      map.set(h.id, h);
    }
    return map;
  }, [directory?.periodsHostInfo]);

  const settledMonthlyKas = useMemo(() => {
    const list = directory?.kasSummary?.monthlyKas || [];
    if (hostInfoById.size === 0) return list;
    return list.filter((item) => {
      const host = hostInfoById.get(item.periodId);
      if (!host) return true;
      return isPeriodDeadlinePassed(host.jatuhTempo, now);
    });
  }, [directory?.kasSummary?.monthlyKas, hostInfoById, now]);

  const settledCumulativeKas = useMemo(() => {
    if (!directory?.kasSummary) return 0;
    if (hostInfoById.size === 0) return directory.kasSummary.cumulativeKas;
    return settledMonthlyKas.reduce((sum, item) => sum + item.totalKasMasuk, 0);
  }, [directory?.kasSummary, hostInfoById, settledMonthlyKas]);

  const pendingHostPeriods = useMemo(() => {
    return (directory?.periodsHostInfo || [])
      .filter((h) => !isPeriodDeadlinePassed(h.jatuhTempo, now))
      .sort((a, b) => a.periodeKe - b.periodeKe);
  }, [directory?.periodsHostInfo, now]);

  const filteredExpenses = useMemo(() => {
    const q = searchExpense.trim().toLowerCase();
    if (!q) return kasExpenses;
    return kasExpenses.filter(
      (item) =>
        item.keterangan.toLowerCase().includes(q) ||
        item.createdByName.toLowerCase().includes(q) ||
        item.tanggal.includes(q)
    );
  }, [kasExpenses, searchExpense]);

  const filteredMembers = useMemo(() => {
    const list = directory?.members || [];
    const q = searchMember.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.nama.toLowerCase().includes(q) ||
        m.whatsapp.toLowerCase().includes(q)
    );
  }, [directory?.members, searchMember]);

  if (!directory) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
          <Users className="h-5 w-5" />
        </div>
        <h2 className="mt-4 font-display text-base font-bold text-slate-900">
          Data Arisan Sedang Disiapkan Admin
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Ringkasan anggota, uang kas, dan jadwal tuan rumah akan tampil otomatis
          setelah Admin membuka dashboard KasArisan.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Tab 1: Uang Kas (Baca-Saja untuk Anggota) */}
      {activeTab === 'kas' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">
                Sisa Saldo Uang Kas Saat Ini
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {formatRupiah(settledCumulativeKas - totalKasKeluar)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Total pemasukan dikurangi pengeluaran
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">
                Total Pemasukan Kas
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatRupiah(settledCumulativeKas)}
              </div>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                Anggota {formatRupiah(directory.kasSummary.kasAnggota)} · Host{' '}
                {formatRupiah(directory.kasSummary.kasTuanRumah)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">
                Total Pengeluaran Kas
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {formatRupiah(totalKasKeluar)}
              </div>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {kasExpenses.length} catatan penggunaan kas
              </div>
            </div>
          </div>

          {pendingHostPeriods.length > 0 && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-4 text-xs text-amber-900">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="space-y-1">
                <div className="font-semibold">
                  Periode aktif / belum melewati batas waktu belum ditambahkan ke Uang Kas
                </div>
                <p className="text-amber-800">
                  Pemasukan uang kas periode berjalan baru akan masuk setelah melewati tanggal &amp; jam jatuh tempo:
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 font-mono text-[11px] font-medium text-amber-900 tabular-nums">
                  {pendingHostPeriods.map((p) => (
                    <span key={p.id}>
                      Bulan {p.periodeKe} ({p.bulanLabel}) · Batas {formatDateTimeID(p.jatuhTempo)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
              <ArrowDownCircle className="h-4 w-4 text-emerald-700" />
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Riwayat Pemasukan Uang Kas Setiap Bulan ({settledMonthlyKas.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Menampilkan pemasukan kas dari periode yang sudah melewati batas waktu jatuh tempo.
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
                  {settledMonthlyKas.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500">
                        Belum ada periode yang melewati batas waktu jatuh tempo untuk ditambahkan ke Uang Kas.
                      </td>
                    </tr>
                  ) : (
                    settledMonthlyKas.map((item) => (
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

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <ArrowUpCircle className="h-4 w-4 text-amber-700" />
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Riwayat Pengeluaran Uang Kas ({filteredExpenses.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Catatan penggunaan uang kas oleh Admin beserta keterangan dan bukti nota
                    jika tersedia.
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
                    <th className="px-6 py-3 text-right">Nominal Keluar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-8 text-center text-sm text-slate-500"
                      >
                        {kasExpenses.length === 0
                          ? 'Belum ada pengeluaran uang kas yang dicatat oleh Admin.'
                          : 'Tidak ada pengeluaran yang cocok dengan pencarian.'}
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
                        <td className="px-6 py-3.5 text-right font-mono text-xs font-bold text-amber-700 whitespace-nowrap tabular-nums">
                          -{formatRupiah(item.nominal)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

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
                      download={
                        previewNota.notaFileName || `nota-${previewNota.tanggal}.jpg`
                      }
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
      )}

      {/* Tab 2: Jumlah, Nama & Nomor HP Anggota Lain */}
      {activeTab === 'members' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">
                Jumlah Total Anggota
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {directory.totalMembers} Orang
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Terdaftar pada grup {directory.namaGrup}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">
                Anggota Aktif
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {directory.activeMembersCount} Orang
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Ikut dalam putaran periode berjalan
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-emerald-700" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Daftar Nama &amp; Nomor HP Anggota ({filteredMembers.length})
                </h2>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchMember}
                  onChange={(e) => setSearchMember(e.target.value)}
                  placeholder="Cari nama atau nomor HP..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-6 py-3">Urut</th>
                    <th className="px-4 py-3">Nama Anggota</th>
                    <th className="px-4 py-3">Nomor HP / WhatsApp</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-6 py-8 text-center text-sm text-slate-500"
                      >
                        Tidak ada anggota yang cocok dengan pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                          #{String(m.urutan).padStart(2, '0')}
                        </td>
                        <td className="px-4 py-3.5 text-sm font-semibold text-slate-900">
                          {m.nama}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-emerald-700" />
                            <span>+{m.whatsapp}</span>
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-xs">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              m.aktif
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {m.aktif ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Data Mulang-Naro Diri Sendiri */}
      {activeTab === 'mulang_naro' && (
        <div className="space-y-6">
          {!personalLedger || !personalLedger.memberId ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                  <ArrowRightLeft className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Data Mulang-Naro Pribadi Belum Tertaut
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Akun <span className="font-mono font-semibold">@{username}</span> belum
                    memiliki riwayat setoran Mulang-Naro atau belum disinkronkan oleh
                    Admin. Silakan hubungi Admin jika data anggota Anda baru saja
                    ditambahkan.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Data Mulang-Naro Pribadi
                    </div>
                    <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                      {personalLedger.memberNama}
                    </h2>
                    <div className="mt-0.5 font-mono text-xs text-slate-500">
                      +{personalLedger.whatsapp} · @{personalLedger.username}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
                    <span className="text-slate-500">Status Tuan Rumah: </span>
                    <span className="font-semibold text-slate-900">
                      {personalLedger.alreadyHosted
                        ? `Sudah (${personalLedger.hostedPeriodLabel})`
                        : 'Menunggu Giliran'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Piutang Naro Saya (Akan Kembali)
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                    {formatRupiah(personalLedger.totalPiutangNaro)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Total setoran naro yang belum dikembalikan ke Anda
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Kewajiban Mulang Saya
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                    {formatRupiah(personalLedger.totalHutangMulang)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Total mulang yang masih harus dikembalikan
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Saldo Bersih Mulang-Naro Saya
                  </div>
                  <div
                    className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                      personalLedger.netBalance >= 0
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {personalLedger.netBalance >= 0 ? '+' : ''}
                    {formatRupiah(personalLedger.netBalance)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Piutang dikurangi kewajiban pribadi
                  </div>
                </div>
              </div>

              {/* Pasangan Mulang-Naro Khusus Diri Sendiri */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="h-4 w-4 text-emerald-700" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Rincian Mulang-Naro Berjalan Milik Saya (
                    {personalLedger.personalPairs.length})
                  </h3>
                </div>

                {personalLedger.personalPairs.length === 0 ? (
                  <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-sm text-slate-500">
                    Tidak ada tanggungan atau piutang Mulang-Naro pribadi yang terbuka saat ini.
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {personalLedger.personalPairs.map((pair, idx) => {
                      const isCreditor = pair.creditorId === personalLedger.memberId;
                      return (
                        <div
                          key={`${pair.debtorId}-${pair.creditorId}-${idx}`}
                          className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="text-sm">
                            {isCreditor ? (
                              <span>
                                <strong className="text-slate-900">{pair.debtorName}</strong>{' '}
                                masih perlu <strong>Mulang</strong> ke Anda
                              </span>
                            ) : (
                              <span>
                                Anda perlu <strong>Mulang</strong> ke{' '}
                                <strong className="text-slate-900">{pair.creditorName}</strong>
                              </span>
                            )}
                            <div className="text-xs text-slate-500">
                              Asal naro: {pair.originPeriodLabel}
                            </div>
                          </div>
                          <div
                            className={`font-mono text-sm font-bold tabular-nums ${
                              isCreditor ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {isCreditor ? '+' : '-'}
                            {formatRupiah(pair.amount)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Riwayat Setoran Bulanan Diri Sendiri */}
              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
                  <CalendarClock className="h-4 w-4 text-emerald-700" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Riwayat Setoran &amp; Giliran Saya Setiap Bulan
                  </h3>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="px-6 py-3">Periode</th>
                        <th className="px-4 py-3">Tuan Rumah</th>
                        <th className="px-4 py-3">Keterangan</th>
                        <th className="px-4 py-3 text-right">Setoran</th>
                        <th className="px-4 py-3 text-right">Kas</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-6 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {personalLedger.periodHistory.map((item) => (
                        <tr key={item.periodId} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3.5 text-xs font-semibold text-slate-900">
                            Bulan {item.periodeKe} — {item.bulanLabel}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-700">
                            {item.tuanRumahNama}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-700">
                            {item.modeLabel}
                            {item.originPeriodLabel
                              ? ` (${item.originPeriodLabel})`
                              : ''}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                            {item.isHost ? '-' : formatRupiah(item.nominalSetoran)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                            {item.isHost ? '-' : formatRupiah(item.nominalKas)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {item.isHost ? '-' : formatRupiah(item.totalTagihan)}
                          </td>
                          <td className="px-6 py-3.5 text-xs">
                            {item.isHost ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                <Home className="h-3 w-3" />
                                <span>Tuan Rumah</span>
                              </span>
                            ) : item.paid ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Lunas</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                <Clock className="h-3 w-3" />
                                <span>{item.statusPembayaran}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 4: Info Tuan Rumah Setiap Bulannya */}
      {activeTab === 'hosts' && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
            <Home className="h-4 w-4 text-emerald-700" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Info Tuan Rumah Setiap Bulannya ({directory.periodsHostInfo.length})
              </h2>
              <p className="text-xs text-slate-500">
                Daftar tuan rumah penerima arisan dan batas jatuh tempo setiap periode.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Bulan ke-</th>
                  <th className="px-4 py-3">Periode</th>
                  <th className="px-4 py-3">Tuan Rumah</th>
                  <th className="px-4 py-3">Jatuh Tempo</th>
                  <th className="px-6 py-3 text-right">Status Periode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {directory.periodsHostInfo.map((p) => (
                  <tr
                    key={p.id}
                    className={
                      p.isActivePeriod ? 'bg-emerald-50/50' : 'hover:bg-slate-50/70'
                    }
                  >
                    <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-600">
                      #{String(p.periodeKe).padStart(2, '0')}
                    </td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-slate-900">
                      {p.bulanLabel}
                    </td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-emerald-800">
                      {p.tuanRumahNama}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                      {formatDateTimeID(p.jatuhTempo)}
                    </td>
                    <td className="px-6 py-3.5 text-right text-xs">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          p.isActivePeriod
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p.isActivePeriod ? 'Periode Aktif' : 'Tercatat'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
