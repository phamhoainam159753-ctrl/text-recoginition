'use client';

import React from 'react';
import { FlaskConical, History, Languages, ScanText, Zap } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export interface HeaderProps {
  isLabMode: boolean;
  onToggleLabMode: (lab: boolean) => void;
  historyCount: number;
  onOpenHistory: () => void;
}

export function Header({
  isLabMode,
  onToggleLabMode,
  historyCount,
  onOpenHistory,
}: HeaderProps) {
  const { locale, setLocale, t } = useI18n();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <ScanText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {t('appName')}
            </h1>
            <p className="hidden text-xs text-slate-500 sm:block dark:text-slate-400">
              {t('appSubtitle')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Mode vs XLA Lab Mode */}
          <div
            role="group"
            aria-label={t('labMode')}
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => onToggleLabMode(false)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                !isLabMode
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              {t('quickMode')}
            </button>
            <button
              type="button"
              onClick={() => onToggleLabMode(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                isLabMode
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              {t('labMode')}
            </button>
          </div>

          {/* History Button */}
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <History className="h-3.5 w-3.5" />
            <span>{t('history')}</span>
            {historyCount > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-blue-100 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {historyCount}
              </span>
            )}
          </button>

          {/* VI / EN Language Switcher */}
          <button
            type="button"
            onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
            aria-label={t('toggleLanguage')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Languages className="h-3.5 w-3.5 text-blue-600" />
            <span>{locale === 'vi' ? 'VI' : 'EN'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
