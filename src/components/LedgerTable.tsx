import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  MessageCircle,
  Minus,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  ArisanConfig,
  ArisanPeriod,
  ComputedLedgerRow,
} from '../types/arisan';
import { buildWhatsAppMessage, formatDateTimeID, formatRupiah } from '../data/initialArisan';

interface LedgerTableProps {
  period: ArisanPeriod;
  rows: ComputedLedgerRow[];
  hostName: string;
  config: ArisanConfig;
  onTogglePaid: (memberId: string) => void;
  onUpdateNaroNominal: (memberId: string, newAmount: number) => void;
  onToggleKasEnabled: (memberId: string) => void;
  onMarkWaSent: (memberId: string) => void;
}

export const LedgerTable: React.FC<LedgerTableProps> = ({
  period,
  rows,
  hostName,
  config,
  onTogglePaid,
  onUpdateNaroNominal,
  onToggleKasEnabled,
  onMarkWaSent,
}) => {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [draftAmount, setDraftAmount] = useState<string>('');

  const filteredRows = rows.filter((row) => {
    const matchesSearch =
      row.member.nama.toLowerCase().includes(search.toLowerCase()) ||
      row.modeLabel.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (filterStatus === 'paid') return row.paid;
    if (filterStatus === 'unpaid') return !row.paid;
    return true;
  });

  const NARO_STEP = 50000;

  const startEditNaro = (row: ComputedLedgerRow) => {
    if (row.mode !== 'NARO') return;
    setEditingMemberId(row.member.id);
    setDraftAmount(String(row.nominalSetoran));
  };

  const adjustDraftAmount = (delta: number) => {
    const current = Math.max(0, Number(draftAmount.replace(/[^0-9]/g, '')) || 0);
    const next = Math.max(0, current + delta);
    setDraftAmount(String(next));
  };

  const commitEditNaro = (memberId: string) => {
    const parsed = Number(draftAmount.replace(/[^0-9]/g, ''));
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onUpdateNaroNominal(memberId, parsed);
    }
    setEditingMemberId(null);
  };

  const totalSetoran = filteredRows.reduce((sum, r) => sum + r.nominalSetoran, 0);
  const totalKasAnggota = filteredRows.reduce((sum, r) => sum + r.nominalKas, 0);
  const disabledKasCount = filteredRows.filter((r) => !r.kasEnabled).length;
  const totalTagihan = filteredRows.reduce((sum, r) => sum + r.totalTagihan, 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama penyetor atau metode..."
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-500">
            Tuan Rumah (<strong className="text-slate-800">{hostName}</strong>) otomatis tidak masuk daftar setoran
          </span>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setFilterStatus('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                filterStatus === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua ({rows.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('paid')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                filterStatus === 'paid'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lunas ({rows.filter((r) => r.paid).length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('unpaid')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                filterStatus === 'unpaid'
                  ? 'bg-white text-amber-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Belum ({rows.filter((r) => !r.paid).length})
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
              <th className="py-3 pl-5 pr-3">No</th>
              <th className="px-3 py-3">Nama Anggota Penyetor</th>
              <th className="px-3 py-3">Metode Mulang-Naro</th>
              <th className="px-3 py-3 text-right">Nominal Setoran</th>
              <th className="px-3 py-3 text-right">Kas Anggota</th>
              <th className="px-3 py-3 text-right">Total Tagihan</th>
              <th className="px-3 py-3">Status Pembayaran</th>
              <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-sm text-slate-500">
                  Tidak ada anggota penyetor yang cocok dengan pencarian atau filter.
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => {
                const isEditing = editingMemberId === row.member.id;
                const waUrl = `https://wa.me/${row.member.whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  buildWhatsAppMessage(row, period, hostName, config)
                )}`;

                return (
                  <tr
                    key={row.member.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="py-3 pl-5 pr-3 font-mono text-xs text-slate-400 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900">{row.member.nama}</div>
                      <div className="font-mono text-xs text-slate-500 tabular-nums">
                        +{row.member.whatsapp}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col">
                        <span
                          className={`text-xs font-semibold ${
                            row.mode === 'MULANG' ? 'text-amber-700' : 'text-slate-700'
                          }`}
                        >
                          {row.mode === 'MULANG'
                            ? 'Mulang · Wajib Sesuai Naro'
                            : 'Naro · Setoran Baru'}
                        </span>
                        <span className="text-xs text-slate-500">
                          {row.mode === 'MULANG'
                            ? `Kembalikan naro ${row.originPeriodLabel || 'lalu'}`
                            : 'Dicatat sebagai piutang'}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => adjustDraftAmount(-NARO_STEP)}
                            disabled={
                              (Number(draftAmount.replace(/[^0-9]/g, '')) || 0) <= 0
                            }
                            title="Kurangi Rp 50.000"
                            aria-label="Kurangi nominal naro Rp 50.000"
                            className="flex h-8 w-8 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            step={NARO_STEP}
                            value={draftAmount}
                            onChange={(e) => setDraftAmount(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEditNaro(row.member.id);
                              if (e.key === 'Escape') setEditingMemberId(null);
                            }}
                            autoFocus
                            className="h-8 w-24 rounded border border-emerald-600 bg-white px-2 text-right font-mono text-xs text-slate-900 tabular-nums focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => adjustDraftAmount(NARO_STEP)}
                            title="Tambah Rp 50.000"
                            aria-label="Tambah nominal naro Rp 50.000"
                            className="flex h-8 w-8 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => commitEditNaro(row.member.id)}
                            title="Simpan nominal naro"
                            aria-label="Simpan nominal naro"
                            className="flex h-8 w-8 items-center justify-center rounded bg-emerald-700 text-white hover:bg-emerald-800"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMemberId(null)}
                            title="Batal"
                            aria-label="Batalkan ubah nominal naro"
                            className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <span
                            className={
                              row.mode === 'MULANG'
                                ? 'font-semibold text-amber-800'
                                : 'font-medium text-slate-900'
                            }
                          >
                            {formatRupiah(row.nominalSetoran)}
                          </span>
                          {row.mode === 'NARO' && !row.paid && (
                            <button
                              type="button"
                              onClick={() => startEditNaro(row)}
                              title="Ubah nominal Naro"
                              aria-label={`Ubah nominal naro ${row.member.nama}`}
                              className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      <div className="inline-flex items-center justify-end gap-2">
                        <div className="flex flex-col items-end">
                          <span
                            className={
                              row.kasEnabled
                                ? 'text-slate-700'
                                : 'text-slate-400 line-through decoration-slate-300'
                            }
                          >
                            {row.kasEnabled
                              ? formatRupiah(row.nominalKas)
                              : formatRupiah(config.kasAnggota)}
                          </span>
                          {!row.kasEnabled && (
                            <span className="font-sans text-[10px] font-medium text-amber-700">
                              Rp 0 · Nonaktif
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={row.kasEnabled}
                          aria-label={
                            row.kasEnabled
                              ? `Nonaktifkan kas ${row.member.nama}`
                              : `Aktifkan kas ${row.member.nama}`
                          }
                          title={
                            row.kasEnabled
                              ? 'Kas aktif (klik untuk menonaktifkan jika belum bayar kas)'
                              : 'Kas nonaktif (klik untuk mengaktifkan kembali)'
                          }
                          onClick={() => onToggleKasEnabled(row.member.id)}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600/30 ${
                            row.kasEnabled
                              ? 'border-emerald-600 bg-emerald-600'
                              : 'border-slate-300 bg-slate-200'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                              row.kasEnabled ? 'translate-x-4' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {formatRupiah(row.totalTagihan)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col">
                        {row.paid ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>{row.statusPembayaran}</span>
                          </span>
                        ) : row.statusPembayaran === 'Segera Jatuh Tempo' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>Segera Jatuh Tempo</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            <span>Menunggu Pembayaran</span>
                          </span>
                        )}
                        <span className="mt-0.5 text-[11px] text-slate-400">
                          {row.paid && row.paidAt
                            ? `Bayar: ${formatDateTimeID(row.paidAt)}`
                            : row.waLastSentAt
                              ? `WA terkirim: ${formatDateTimeID(row.waLastSentAt)}`
                              : 'Belum ada konfirmasi'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {!row.paid && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onMarkWaSent(row.member.id)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 whitespace-nowrap"
                          >
                            <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Ingatkan WA</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onTogglePaid(row.member.id)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            row.paid
                              ? 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                              : 'bg-emerald-700 text-white hover:bg-emerald-800'
                          }`}
                        >
                          {row.paid ? <span>Batalkan</span> : <span>Tandai Lunas</span>}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
              <td className="py-3.5 pl-5 pr-3" colSpan={3}>
                Total Daftar Setoran ({filteredRows.length} Penyetor)
              </td>
              <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                {formatRupiah(totalSetoran)}
              </td>
              <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                <div>{formatRupiah(totalKasAnggota)}</div>
                {disabledKasCount > 0 && (
                  <div className="font-sans text-[11px] font-medium text-amber-700">
                    {disabledKasCount} nonaktif
                  </div>
                )}
              </td>
              <td className="px-3 py-3.5 text-right font-mono text-emerald-800 tabular-nums">
                {formatRupiah(totalTagihan)}
              </td>
              <td className="px-3 py-3.5 text-xs text-slate-600" colSpan={2}>
                {filteredRows.filter((r) => r.paid).length} dari {filteredRows.length} Lunas
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
