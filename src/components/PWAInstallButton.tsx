import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Instal Aplikasi Android</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
      >
        <Smartphone className="h-3.5 w-3.5 text-emerald-700" />
        <span className="hidden sm:inline">{isIOS ? 'Instal di iOS' : 'Instal ke HP (Offline)'}</span>
        <span className="sm:hidden">Instal HP</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-emerald-700" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  {isIOS ? 'Instal KasArisan di iPhone / iPad' : 'Instal KasArisan sebagai Aplikasi Android'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan instal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm text-slate-600">
                <li>1. Ketuk tombol <strong>Bagikan (Share)</strong> di bilah Safari.</li>
                <li>2. Gulir ke bawah dan pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
                <li>3. Buka ikon <strong>KasArisan</strong> dari layar utama—aplikasi berjalan penuh dan tetap bisa dipakai secara offline.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 text-sm text-slate-600">
                <li>1. Buka URL aplikasi ini menggunakan <strong>Google Chrome</strong> di HP Android Anda.</li>
                <li>2. Ketuk ikon <strong>titik tiga (⋮)</strong> di pojok kanan atas, lalu pilih <strong>Instal aplikasi / Tambahkan ke Layar utama</strong>.</li>
                <li>3. Ikon <strong>KasArisan</strong> akan terpasang di HP dan seluruh pencatatan setoran, anggota, surat undangan, serta ekspor JPG/PDF berjalan <strong>100% offline</strong>.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 h-10 w-full rounded-lg bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
      <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
      <span>
        <strong>Mode Offline Aktif:</strong> Data tersimpan lokal di perangkat Anda. Pencatatan setoran, manajemen anggota, surat undangan, dan ekspor JPG/PDF tetap berjalan normal tanpa internet.
      </span>
    </div>
  );
};
