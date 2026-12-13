import React from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';
import { ConfirmDialogState } from '../types/arisan';

interface ConfirmModalProps {
  dialog: ConfirmDialogState | null;
  isLoading?: boolean;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  dialog,
  isLoading = false,
  onClose,
}) => {
  if (!dialog || !dialog.open) return null;

  const isDanger = dialog.variant === 'danger';
  const isWarning = dialog.variant === 'warning';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                isDanger
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : isWarning
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              {isDanger || isWarning ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3
                id="confirm-modal-title"
                className="font-display text-base font-bold text-slate-900"
              >
                {dialog.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {dialog.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {dialog.details && dialog.details.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
            {dialog.details.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono text-slate-400">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            {dialog.cancelLabel || 'Batal'}
          </button>
          <button
            type="button"
            onClick={() => dialog.onConfirm()}
            disabled={isLoading}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50 whitespace-nowrap ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700'
                : isWarning
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            {isLoading ? 'Memproses...' : dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
