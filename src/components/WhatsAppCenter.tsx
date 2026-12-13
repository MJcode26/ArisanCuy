import React, { useState } from 'react';
import {
  BellRing,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
} from 'lucide-react';
import {
  ArisanConfig,
  ArisanPeriod,
  ComputedLedgerRow,
  Member,
  PeriodSettlementSummary,
} from '../types/arisan';
import {
  buildHostSettlementWhatsAppMessage,
  buildWhatsAppGroupBroadcast,
  buildWhatsAppMessage,
  formatDateTimeID,
  formatRupiah,
} from '../data/initialArisan';

interface WhatsAppCenterProps {
  period: ArisanPeriod;
  rows: ComputedLedgerRow[];
  hostMember?: Member;
  hostName: string;
  config: ArisanConfig;
  settlement: PeriodSettlementSummary;
  onUpdateConfig: (patch: Partial<ArisanConfig>) => void;
  onMarkWaSent: (memberId: string) => void;
}

export const WhatsAppCenter: React.FC<WhatsAppCenterProps> = ({
  period,
  rows,
  hostMember,
  hostName,
  config,
  settlement,
  onUpdateConfig,
  onMarkWaSent,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const mulangRows = rows.filter((r) => r.mode === 'MULANG');
  const [selectedPreviewId, setSelectedPreviewId] = useState<string>(
    mulangRows.find((r) => !r.paid)?.member.id || mulangRows[0]?.member.id || ''
  );

  const unpaidMulangRows = mulangRows.filter((r) => !r.paid);
  const previewRow =
    mulangRows.find((r) => r.member.id === selectedPreviewId) || mulangRows[0];

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const dueMs = new Date(period.jatuhTempo).getTime() - Date.now();
  const hoursRemaining = Math.max(0, Math.floor(dueMs / (1000 * 60 * 60)));
  const isWithinAutoReminderWindow = hoursRemaining <= config.waReminderDaysBefore * 24;

  const groupBroadcast = buildWhatsAppGroupBroadcast(rows, period, hostName, config);
  const hostSummaryMsg = buildHostSettlementWhatsAppMessage(
    hostName,
    period,
    config,
    settlement
  );
  const hostWaLink = hostMember
    ? `https://wa.me/${hostMember.whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
        hostSummaryMsg
      )}`
    : null;

  return (
    <div className="space-y-6">
      {/* Reminder Policy Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-emerald-700" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Pengingat Pembayaran Otomatis via WhatsApp
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Daftar pengingat WhatsApp menampilkan khusus anggota dengan kewajiban <strong>Mulang</strong> (wajib). Anggota dengan setoran <strong>Naro</strong> dan Tuan Rumah tidak ditampilkan pada daftar pengingat.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
              <span className="text-slate-500">Jadwal Pengingat: </span>
              <span className="font-semibold text-slate-900">
                H-{config.waReminderDaysBefore} Batas Waktu
              </span>
              <span className="mx-2 text-slate-300">·</span>
              <span
                className={
                  isWithinAutoReminderWindow
                    ? 'font-semibold text-amber-700'
                    : 'font-semibold text-emerald-700'
                }
              >
                {hoursRemaining > 0
                  ? isWithinAutoReminderWindow
                    ? `Aktif (${hoursRemaining} jam lagi)`
                    : `Terjadwal (${hoursRemaining} jam lagi)`
                  : 'Periode pengingat aktif'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Host Net Payout Summary Card */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="text-xs font-semibold text-emerald-800">
            Ringkasan Penerimaan Tuan Rumah ({hostName})
          </div>
          <div className="mt-1 text-sm text-slate-700">
            Bruto <span className="font-mono font-semibold">{formatRupiah(settlement.totalSetoranBrutoPaid)}</span> − Kas Tuan Rumah{' '}
            <span className="font-mono font-semibold">{formatRupiah(settlement.kasTuanRumah)}</span> − Admin{' '}
            <span className="font-mono font-semibold">{formatRupiah(settlement.biayaAdminTuanRumah)}</span> ={' '}
            <span className="font-mono font-bold text-emerald-800">
              {formatRupiah(settlement.danaBersihTuanRumahPaid)}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy(hostSummaryMsg, 'host')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 whitespace-nowrap"
          >
            {copiedId === 'host' ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Salin Rincian Host</span>
              </>
            )}
          </button>
          {hostWaLink && (
            <a
              href={hostWaLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Kirim ke Tuan Rumah</span>
              <ExternalLink className="h-3 w-3 opacity-80" />
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Queue of Depositor Members */}
        <div className="rounded-xl border border-slate-200 bg-white xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Daftar Pengingat Penyetor Mulang ({unpaidMulangRows.length} Belum Lunas)
              </h3>
              <p className="text-xs text-slate-500">
                Hanya menampilkan penyetor wajib (Mulang). Penyetor Naro tidak ditampilkan di daftar ini.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(groupBroadcast, 'group')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              {copiedId === 'group' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Rekap Grup Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Rekap Grup WA</span>
                </>
              )}
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {mulangRows.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                Tidak ada anggota dengan kewajiban Mulang pada periode ini. Anggota mode Naro tidak ditampilkan pada daftar pengingat.
              </div>
            ) : (
              mulangRows.map((row) => {
                const personalMsg = buildWhatsAppMessage(row, period, hostName, config);
                const waLink = `https://wa.me/${row.member.whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  personalMsg
                )}`;

              return (
                <div
                  key={row.member.id}
                  className={`flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center ${
                    row.paid ? 'bg-slate-50/50 opacity-85' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedPreviewId(row.member.id)}
                        className="truncate text-left text-sm font-semibold text-slate-900 hover:text-emerald-700"
                      >
                        {row.member.nama}
                      </button>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="font-mono text-xs text-slate-500">
                        +{row.member.whatsapp}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span>{row.mode === 'MULANG' ? 'Mulang' : 'Naro'}</span>
                      <span>·</span>
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        {formatRupiah(row.totalTagihan)}
                      </span>
                      <span>·</span>
                      {row.paid ? (
                        <span className="font-semibold text-emerald-700">Sudah Lunas</span>
                      ) : row.waLastSentAt ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <Clock className="h-3 w-3" />
                          Terkirim {formatDateTimeID(row.waLastSentAt)}
                        </span>
                      ) : (
                        <span className="font-medium text-amber-700">Siap dikirim pengingat</span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(personalMsg, row.member.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      {copiedId === row.member.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>

                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onMarkWaSent(row.member.id)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        row.paid
                          ? 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                          : 'bg-emerald-700 text-white hover:bg-emerald-800'
                      }`}
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Kirim WA</span>
                      <ExternalLink className="h-3 w-3 opacity-80" />
                    </a>
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Template & Live Preview */}
        <div className="space-y-6 xl:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Pengaturan & Template Pengingat
              </h3>
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-600">Jadwal H-</label>
                <select
                  value={config.waReminderDaysBefore}
                  onChange={(e) =>
                    onUpdateConfig({ waReminderDaysBefore: Number(e.target.value) })
                  }
                  className="h-8 rounded-md border border-slate-200 bg-slate-50 px-2 font-mono text-xs text-slate-900"
                >
                  <option value={1}>1 Hari</option>
                  <option value={2}>2 Hari</option>
                  <option value={3}>3 Hari</option>
                  <option value={5}>5 Hari</option>
                  <option value={7}>7 Hari</option>
                </select>
              </div>
            </div>

            <div className="mt-3">
              <textarea
                rows={7}
                value={config.waTemplate}
                onChange={(e) => onUpdateConfig({ waTemplate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                Variabel otomatis: <code>{'{nama}'}</code>, <code>{'{bulan}'}</code>,{' '}
                <code>{'{tuan_rumah}'}</code>, <code>{'{jenis}'}</code>,{' '}
                <code>{'{setoran}'}</code>, <code>{'{kas}'}</code>,{' '}
                <code>{'{total}'}</code>, <code>{'{jatuh_tempo}'}</code>
              </p>
            </div>
          </div>

          {previewRow && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-emerald-700" />
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Pratinjau Pesan WhatsApp
                  </h3>
                </div>
                <select
                  value={previewRow.member.id}
                  onChange={(e) => setSelectedPreviewId(e.target.value)}
                  className="h-8 max-w-[180px] rounded-md border border-slate-200 bg-slate-50 px-2 text-xs text-slate-800"
                >
                  {mulangRows.map((r) => (
                    <option key={r.member.id} value={r.member.id}>
                      {r.member.nama}
                    </option>
                  ))}
                </select>
              </div>
              <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5 font-sans text-xs leading-relaxed text-slate-800">
                {buildWhatsAppMessage(previewRow, period, hostName, config)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
