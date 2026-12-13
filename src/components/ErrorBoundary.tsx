import React from 'react';
import { AlertTriangle, ExternalLink, RefreshCw } from 'lucide-react';
import { FIRESTORE_QUOTA_UPGRADE_URL, isQuotaExceededError } from '../services/accessControl';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

function formatReadableError(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed.error && parsed.operationType) {
      return `${parsed.error} (${parsed.operationType}${parsed.path ? `: ${parsed.path}` : ''})`;
    }
  } catch {
    // Plain error string
  }
  return raw || 'Terjadi kesalahan sistem yang tidak terduga.';
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const quota = isQuotaExceededError(error);
    return {
      hasError: true,
      errorMessage: quota
        ? 'Kuota tulis/baca gratis harian Firebase Firestore telah tercapai. Kuota otomatis direset setiap hari pada tengah malam waktu Pasifik (~15:00 WIB).'
        : formatReadableError(error.message),
      isQuotaError: quota,
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md rounded-xl border border-red-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  {this.state.isQuotaError
                    ? 'Batas Kuota Harian Database Tercapai'
                    : 'Terjadi Gangguan Akses Data'}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {this.state.errorMessage}
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              {this.state.isQuotaError && (
                <a
                  href={FIRESTORE_QUOTA_UPGRADE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <span>Cek Kuota Firestore</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Muat Ulang Aplikasi</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
