import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileImage,
  FileText,
  MessageCircle,
  Plus,
  Printer,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  ArisanConfig,
  ArisanPeriod,
  ComputedLedgerRow,
  Member,
} from '../types/arisan';
import {
  buildHostSettlementWhatsAppMessage,
  computePeriodSettlement,
  formatDateTimeID,
  formatRupiah,
} from '../data/initialArisan';
import {
  createReportJpgFile,
  downloadReportJPG,
  downloadReportPDF,
  renderReportCanvas,
  triggerJpgDownload,
} from '../services/reportExport';

interface ReportPreviewPanelProps {
  config: ArisanConfig;
  period: ArisanPeriod;
  periods: ArisanPeriod[];
  allRowsByPeriod: Record<string, ComputedLedgerRow[]>;
  members: Member[];
  rows: ComputedLedgerRow[];
  hostName: string;
  cumulativeKas: number;
  onSelectPeriod: (periodId: string) => void;
  onCreatePeriod: () => void;
  onUpdatePeriod: (
    periodId: string,
    payload: {
      periodeKe: number;
      bulanLabel: string;
      tuanRumahId: string;
      jatuhTempo: string;
    }
  ) => void;
  onDeletePeriod: (periodId: string) => void;
}

interface WaHostShareState {
  periodLabel: string;
  periodeKe: number;
  hostName: string;
  hostPhone: string;
  filename: string;
  dataUrl: string;
  message: string;
  waUrl: string;
  canNativeShare: boolean;
  file: File;
}

export const ReportPreviewPanel: React.FC<ReportPreviewPanelProps> = ({
  config,
  period,
  periods,
  allRowsByPeriod,
  members,
  rows,
  hostName,
  cumulativeKas,
  onSelectPeriod,
  onCreatePeriod,
  onUpdatePeriod,
  onDeletePeriod,
}) => {
  const [previewSrc, setPreviewSrc] = useState<string>('');
  const [downloading, setDownloading] = useState<'jpg' | 'pdf' | 'wa' | null>(null);
  const [waSuccessNotice, setWaSuccessNotice] = useState<string | null>(null);
  const [waShareModal, setWaShareModal] = useState<WaHostShareState | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  // Edit period modal state
  const [editingPeriod, setEditingPeriod] = useState<ArisanPeriod | null>(null);
  const [editPeriodeKe, setEditPeriodeKe] = useState<number>(1);
  const [editBulanLabel, setEditBulanLabel] = useState<string>('');
  const [editTuanRumahId, setEditTuanRumahId] = useState<string>('');
  const [editJatuhTempo, setEditJatuhTempo] = useState<string>('');
  const [editError, setEditError] = useState<string | null>(null);

  const memberMap = Object.fromEntries(members.map((m) => [m.id, m.nama]));
  const sortedPeriods = [...periods].sort((a, b) => a.periodeKe - b.periodeKe);

  useEffect(() => {
    const canvas = renderReportCanvas({
      config,
      period,
      rows,
      hostName,
      cumulativeKas,
    });
    setPreviewSrc(canvas.toDataURL('image/jpeg', 0.92));
  }, [config, period, rows, hostName, cumulativeKas]);

  const handleDownloadJpg = () => {
    setDownloading('jpg');
    try {
      downloadReportJPG({ config, period, rows, hostName, cumulativeKas });
    } finally {
      setTimeout(() => setDownloading(null), 400);
    }
  };

  const handleDownloadPdf = () => {
    setDownloading('pdf');
    try {
      downloadReportPDF({ config, period, rows, hostName, cumulativeKas });
    } finally {
      setTimeout(() => setDownloading(null), 400);
    }
  };

  const handleSendJpgToHostWa = async (targetPeriod: ArisanPeriod = period) => {
    setDownloading('wa');
    setWaSuccessNotice(null);
    try {
      const targetRows =
        targetPeriod.id === period.id ? rows : allRowsByPeriod[targetPeriod.id] || [];
      const targetHostMember = members.find((m) => m.id === targetPeriod.tuanRumahId);
      const targetHostName = targetHostMember?.nama || 'Tuan Rumah';
      const targetSettlement = computePeriodSettlement(targetRows, config);

      const message = [
        buildHostSettlementWhatsAppMessage(
          targetHostName,
          targetPeriod,
          config,
          targetSettlement
        ),
        '',
        '(Terlampir gambar rekap laporan arisan dalam format JPG)',
      ].join('\n');

      const hostPhone = targetHostMember?.whatsapp.replace(/[^0-9]/g, '') || '';
      const waUrl = hostPhone
        ? `https://wa.me/${hostPhone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;

      const { file, dataUrl, filename } = await createReportJpgFile({
        config,
        period: targetPeriod,
        rows: targetRows,
        hostName: targetHostName,
        cumulativeKas,
      });

      const canNativeShare =
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canNativeShare) {
        try {
          await navigator.share({
            files: [file],
            title: `Rekap ${config.namaGrup} - ${targetPeriod.bulanLabel}`,
            text: message,
          });
          setWaSuccessNotice(
            `Gambar JPG rekap ${targetPeriod.bulanLabel} siap dibagikan ke WhatsApp ${targetHostName}.`
          );
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
          // Fall through to automatic JPG download + WhatsApp chat modal
        }
      }

      // Desktop / iframe fallback: download JPG immediately + open guided WhatsApp modal
      triggerJpgDownload(dataUrl, filename);
      setCopiedMsg(false);
      setWaShareModal({
        periodLabel: targetPeriod.bulanLabel,
        periodeKe: targetPeriod.periodeKe,
        hostName: targetHostName,
        hostPhone,
        filename,
        dataUrl,
        message,
        waUrl,
        canNativeShare,
        file,
      });
    } finally {
      setDownloading(null);
    }
  };

  const handleCopyWaMessage = async () => {
    if (!waShareModal) return;
    try {
      await navigator.clipboard.writeText(waShareModal.message);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const openEditModal = (target: ArisanPeriod) => {
    setEditingPeriod(target);
    setEditPeriodeKe(target.periodeKe);
    setEditBulanLabel(target.bulanLabel);
    setEditTuanRumahId(target.tuanRumahId);
    setEditJatuhTempo(target.jatuhTempo);
    setEditError(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPeriod) return;

    const trimmedLabel = editBulanLabel.trim();
    if (!trimmedLabel) {
      setEditError('Label bulan / periode wajib diisi.');
      return;
    }
    if (!Number.isFinite(editPeriodeKe) || editPeriodeKe < 1) {
      setEditError('Nomor urut periode minimal 1.');
      return;
    }
    if (!editTuanRumahId) {
      setEditError('Tuan rumah wajib dipilih.');
      return;
    }
    if (!editJatuhTempo) {
      setEditError('Tanggal jatuh tempo wajib diisi.');
      return;
    }

    onUpdatePeriod(editingPeriod.id, {
      periodeKe: Math.floor(editPeriodeKe),
      bulanLabel: trimmedLabel,
      tuanRumahId: editTuanRumahId,
      jatuhTempo: editJatuhTempo,
    });
    setEditingPeriod(null);
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Rekap Laporan Bulanan (PDF &amp; JPG)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Pilih periode dari daftar di bawah untuk pratinjau, edit, hapus, atau unduh laporan rekap periode{' '}
              <strong className="text-slate-900">{period.bulanLabel}</strong> dalam format JPG dan PDF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSendJpgToHostWa(period)}
              disabled={downloading !== null}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>
                {downloading === 'wa' ? 'Menyiapkan JPG...' : 'Kirim JPG ke WA Tuan Rumah'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJpg}
              disabled={downloading !== null}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
            >
              <FileImage className="h-4 w-4 text-emerald-700" />
              <span>{downloading === 'jpg' ? 'Menyiapkan JPG...' : 'Unduh JPG'}</span>
              <Download className="h-3.5 w-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading !== null}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
            >
              <FileText className="h-4 w-4 text-slate-600" />
              <span>{downloading === 'pdf' ? 'Menyiapkan PDF...' : 'Unduh PDF'}</span>
              <Printer className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </div>
        </div>

        {waSuccessNotice && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{waSuccessNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setWaSuccessNotice(null)}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Tutup
            </button>
          </div>
        )}
      </div>

      {/* Period List (Manage & Select for Recap) */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-emerald-700" />
            <h3 className="font-display text-base font-bold text-slate-900">
              Daftar Periode Arisan
            </h3>
            <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
              ({sortedPeriods.length} Periode)
            </span>
          </div>

          <button
            type="button"
            onClick={onCreatePeriod}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Periode</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-3">Ke-</th>
                <th className="px-3 py-3">Periode / Bulan</th>
                <th className="px-3 py-3">Tuan Rumah</th>
                <th className="px-3 py-3">Jatuh Tempo</th>
                <th className="px-3 py-3 text-right">Progres &amp; Dana Bersih</th>
                <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedPeriods.map((p) => {
                const isSelected = p.id === period.id;
                const pRows = allRowsByPeriod[p.id] || [];
                const pPaidCount = pRows.filter((r) => r.paid).length;
                const pSettlement = computePeriodSettlement(pRows, config);
                const pHostName = memberMap[p.tuanRumahId] || 'Tuan Rumah';

                return (
                  <tr
                    key={p.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3 pl-5 pr-3 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                      #{String(p.periodeKe).padStart(2, '0')}
                    </td>

                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900">{p.bulanLabel}</div>
                      {isSelected && (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Sedang Dipratinjau</span>
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 font-medium text-slate-800">{pHostName}</td>

                    <td className="px-3 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {formatDateTimeID(p.jatuhTempo)}
                    </td>

                    <td className="px-3 py-3 text-right">
                      <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(pSettlement.danaBersihTuanRumahPaid)}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                        {pPaidCount}/{pRows.length} penyetor lunas
                      </div>
                    </td>

                    <td className="py-3 pl-3 pr-5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectPeriod(p.id)}
                          disabled={isSelected}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            isSelected
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 cursor-default'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{isSelected ? 'Dipilih' : 'Lihat Rekap'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSendJpgToHostWa(p)}
                          disabled={downloading !== null}
                          title={`Kirim rekap JPG ke WhatsApp ${pHostName}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap disabled:opacity-50"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WA Host (JPG)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          disabled={sortedPeriods.length <= 1}
                          onClick={() => onDeletePeriod(p.id)}
                          title={
                            sortedPeriods.length <= 1
                              ? 'Minimal harus ada 1 periode arisan'
                              : `Hapus periode ${p.bulanLabel}`
                          }
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Preview Canvas Output */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 md:p-6">
        <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
          <span>
            Pratinjau Dokumen Resmi · Bulan ke-{period.periodeKe} ({period.bulanLabel})
          </span>
          <span className="font-mono">2480px High-DPI · Siap Bagikan</span>
        </div>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
          {previewSrc ? (
            <img
              src={previewSrc}
              alt={`Pratinjau Rekap Laporan Arisan ${period.bulanLabel}`}
              className="block w-full h-auto"
            />
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              Menyusun pratinjau laporan...
            </div>
          )}
        </div>
      </div>

      {/* Edit Period Modal */}
      {editingPeriod && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit3 className="h-4 w-4 text-emerald-700" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  Edit Periode Arisan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPeriod(null)}
                aria-label="Tutup modal edit periode"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4 text-sm">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Periode Ke-
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editPeriodeKe}
                    onChange={(e) => setEditPeriodeKe(Number(e.target.value) || 1)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Label Bulan / Periode
                  </label>
                  <input
                    type="text"
                    required
                    value={editBulanLabel}
                    onChange={(e) => setEditBulanLabel(e.target.value)}
                    placeholder="Contoh: November 2026"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tuan Rumah (Otomatis Keluar dari Daftar Setoran)
                </label>
                <select
                  value={editTuanRumahId}
                  onChange={(e) => setEditTuanRumahId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal &amp; Jam Jatuh Tempo
                </label>
                <input
                  type="datetime-local"
                  required
                  value={editJatuhTempo}
                  onChange={(e) => setEditJatuhTempo(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              {editError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {editError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingPeriod(null)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Send JPG to Tuan Rumah WhatsApp Modal */}
      {waShareModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-emerald-700" />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Kirim Rekap JPG ke WhatsApp Tuan Rumah
                  </h3>
                  <p className="text-xs text-slate-500">
                    Bulan ke-{waShareModal.periodeKe} ({waShareModal.periodLabel}) · {waShareModal.hostName}
                    {waShareModal.hostPhone ? ` (+${waShareModal.hostPhone})` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWaShareModal(null)}
                aria-label="Tutup dialog kirim WhatsApp"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              File gambar <strong className="font-mono">{waShareModal.filename}</strong> telah otomatis diunduh ke perangkat Anda. Klik <strong>Buka WhatsApp Tuan Rumah</strong> di bawah lalu lampirkan file JPG tersebut pada chat.
            </div>

            <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <img
                src={waShareModal.dataUrl}
                alt={`Pratinjau JPG ${waShareModal.periodLabel}`}
                className="max-h-48 w-full object-cover object-top"
              />
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Pesan Ringkasan Tuan Rumah
                </span>
                <button
                  type="button"
                  onClick={handleCopyWaMessage}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  {copiedMsg ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin Pesan</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700">
                {waShareModal.message}
              </pre>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => triggerJpgDownload(waShareModal.dataUrl, waShareModal.filename)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh Ulang JPG</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setWaShareModal(null)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <a
                  href={waShareModal.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Send className="h-4 w-4" />
                  <span>Buka WhatsApp Tuan Rumah</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

