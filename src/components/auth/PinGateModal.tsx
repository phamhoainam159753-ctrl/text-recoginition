'use client';

import React, { useState } from 'react';
import { Lock, Loader2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export interface PinGateModalProps {
  isOpen: boolean;
  isChecking: boolean;
  error: string | null;
  onSubmit: (pin: string) => void | Promise<void>;
}

export function PinGateModal({
  isOpen,
  isChecking,
  error,
  onSubmit,
}: PinGateModalProps) {
  const { t } = useI18n();
  const [pinInput, setPinInput] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || isChecking) return;
    void onSubmit(pinInput.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-gate-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="pin-gate-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              {t('pinTitle')}
            </h2>
          </div>
        </div>

        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
          {t('pinSubtitle')}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder={t('pinPlaceholder')}
            disabled={isChecking}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isChecking || !pinInput.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isChecking ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('pinChecking')}
              </>
            ) : (
              t('pinSubmit')
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
