import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  LogOut,
  PlusSquare,
  RefreshCw,
  Table,
} from 'lucide-react';
import { SheetSyncState } from '../types/arisan';
import { SheetsAuthAccount } from '../services/googleAuth';
import { extractSpreadsheetId, SheetTabInfo } from '../services/googleSheets';
import { formatDateTimeID } from '../data/initialArisan';

interface GoogleSheetsPanelProps {
  sheetsAccount: SheetsAuthAccount | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  isSyncing: boolean;
  syncError: string | null;
  syncState: SheetSyncState;
  availableTabs: SheetTabInfo[];
  liveSheetPreview: string[][];
  periodLabel: string;
  onLogin: () => void;
  onLogout: () => void;
  onRequestCreateSheet: () => void;
  onRequestLinkSheet: (spreadsheetId: string) => void;
  onRequestSyncSheet: (targetTab?: string) => void;
  onRefreshPreview: () => void;
}

export const GoogleSheetsPanel: React.FC<GoogleSheetsPanelProps> = ({
  sheetsAccount,
  needsAuth,
  isLoggingIn,
  isSyncing,
  syncError,
  syncState,
  availableTabs,
  liveSheetPreview,
  periodLabel,
  onLogin,
  onLogout,
  onRequestCreateSheet,
  onRequestLinkSheet,
  onRequestSyncSheet,
  onRefreshPreview,
}) => {
  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [selectedTab, setSelectedTab] = useState<string>('');

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetUrlInput);
    if (!id) return;
    onRequestLinkSheet(id);
  };

  return (
    <div className="space-y-6">
      {/* Connection Header Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Integrasi Langsung Google Sheets
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Buat spreadsheet baru atau hubungkan Google Sheets Anda. Sistem otomatis menulis daftar penyetor (tanpa Tuan Rumah), rumus kas anggota, potongan kas &amp; admin tuan rumah, status pembayaran bulanan, serta matriks Mulang-Naro.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {needsAuth || !sheetsAccount ? (
              <button
                type="button"
                onClick={onLogin}
                disabled={isLoggingIn}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{isLoggingIn ? 'Menghubungkan...' : 'Hubungkan Akun Google Sheets'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2">
                <div className="text-right">
                  <div className="text-xs font-semibold text-slate-900">
                    {sheetsAccount.displayName || 'Akun Google Sheets'}
                  </div>
                  <div className="text-[11px] text-slate-500">{sheetsAccount.email}</div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Putuskan koneksi Google Sheets"
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Putuskan</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {syncError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {syncError}
          </div>
        )}
      </div>

      {/* Actions Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Create New Spreadsheet */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-emerald-700">
            <PlusSquare className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Buat Google Sheets Arisan Baru
            </h3>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Membuat file spreadsheet baru di Google Drive Anda dengan 3 tab lengkap:
            <span className="font-medium text-slate-800"> Laporan {periodLabel}</span>,{' '}
            <span className="font-medium text-slate-800">Matriks Mulang-Naro</span>, dan{' '}
            <span className="font-medium text-slate-800">Riwayat Periode</span> beserta rumus otomatis (<code className="font-mono text-xs">=SUM</code>, <code className="font-mono text-xs">=IF</code>, <code className="font-mono text-xs">=COUNTIF</code>).
          </p>
          <div className="mt-5">
            <button
              type="button"
              disabled={needsAuth || isSyncing}
              onClick={onRequestCreateSheet}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <PlusSquare className="h-4 w-4" />
              <span>{isSyncing ? 'Memproses...' : 'Buat Google Sheets Sekarang'}</span>
            </button>
          </div>
        </div>

        {/* Link Existing Spreadsheet */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-slate-700">
            <Link2 className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Hubungkan Google Sheets yang Sudah Ada
            </h3>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Tempelkan URL atau ID Google Spreadsheet yang sudah Anda miliki untuk menyinkronkan data arisan langsung ke sheet tersebut.
          </p>
          <form onSubmit={handleLinkSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={sheetUrlInput}
              disabled={needsAuth || isSyncing}
              onChange={(e) => setSheetUrlInput(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={needsAuth || isSyncing || !sheetUrlInput.trim()}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Link2 className="h-4 w-4" />
              <span>Hubungkan</span>
            </button>
          </form>
        </div>
      </div>

      {/* Connected Sheet Controls & Live Data Inspection */}
      {syncState.spreadsheetId && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  {syncState.spreadsheetTitle || 'Spreadsheet Terhubung'}
                </h3>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="font-mono">ID: {syncState.spreadsheetId}</span>
                {syncState.lastSyncedAt && (
                  <>
                    <span>·</span>
                    <span>Sinkron terakhir: {formatDateTimeID(syncState.lastSyncedAt)}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {availableTabs.length > 0 && (
                <select
                  value={selectedTab || syncState.sheetTabName || availableTabs[0]?.title}
                  onChange={(e) => setSelectedTab(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
                >
                  {availableTabs.map((tab) => (
                    <option key={tab.sheetId} value={tab.title}>
                      Tab: {tab.title}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                disabled={needsAuth || isSyncing}
                onClick={() => onRequestSyncSheet(selectedTab || undefined)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Sinkronkan ke Sheets</span>
              </button>

              <button
                type="button"
                disabled={needsAuth || isSyncing}
                onClick={onRefreshPreview}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <Table className="h-3.5 w-3.5" />
                <span>Muat Ulang Data</span>
              </button>

              {syncState.spreadsheetUrl && (
                <a
                  href={syncState.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <span>Buka Google Sheets</span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                </a>
              )}
            </div>
          </div>

          {/* Preview of live cells read back from Google Sheets */}
          <div className="p-6">
            <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
              <span>
                Pratinjau langsung sel dari tab{' '}
                <strong className="text-slate-800">
                  {syncState.sheetTabName || availableTabs[0]?.title || '-'}
                </strong>
              </span>
              <span>{liveSheetPreview.length} baris terbaca</span>
            </div>

            {liveSheetPreview.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 py-10 text-center text-sm text-slate-500">
                Klik &quot;Muat Ulang Data&quot; atau &quot;Sinkronkan ke Sheets&quot; untuk melihat isi Google Sheets secara langsung.
              </div>
            ) : (
              <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <tbody className="divide-y divide-slate-100">
                    {liveSheetPreview.slice(0, 22).map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={
                          rIdx === 0
                            ? 'bg-emerald-700 font-semibold text-white'
                            : rIdx === 6
                              ? 'bg-slate-900 font-semibold text-white'
                              : 'bg-white hover:bg-slate-50'
                        }
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="whitespace-nowrap border-r border-slate-100/60 px-3 py-2 font-mono"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
