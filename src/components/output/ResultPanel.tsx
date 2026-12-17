'use client';

import React from 'react';
import { AlertCircle, Clock, Loader2 } from 'lucide-react';
import type { OcrEngine, OcrMode } from '@/types/ocr';
import { useI18n } from '@/lib/i18n';
import { countWords } from '@/lib/export/text-export';
import { ExportToolbar } from './ExportToolbar';

interface ResultPanelProps {
  text: string;
  onTextChange: (val: string) => void;
  mode: OcrMode;
  onModeChange: (m: OcrMode) => void;
  engine?: OcrEngine;
  onEngineChange?: (engine: OcrEngine) => void;
  isOnline?: boolean;
  ocrProgress?: number | null;
  fileName: string;
  isLoading: boolean;
  error: string | null;
  dipDurationMs?: number;
  ocrDurationMs?: number;
}

export function ResultPanel({
  text,
  onTextChange,
  mode,
  onModeChange,
  engine,
  onEngineChange,
  isOnline = true,
  ocrProgress = null,
  fileName,
  isLoading,
  error,
  dipDurationMs,
  ocrDurationMs,
}: ResultPanelProps) {
  const { t } = useI18n();
  const wordCount = countWords(text);
  const charCount = text.length;

  return (
    <section className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
        <h2 className="text-sm font-semibold text-slate-800">
          {t('resultTitle')}
        </h2>

        {(dipDurationMs !== undefined || ocrDurationMs !== undefined) && (
          <div className="flex items-center gap-2">
            {dipDurationMs !== undefined && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                <Clock className="h-3 w-3" />
                {t('dipTimeLabel')}: {Math.round(dipDurationMs)} ms
              </span>
            )}
            {ocrDurationMs !== undefined && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                <Clock className="h-3 w-3" />
                {t('ocrTimeLabel')}: {Math.round(ocrDurationMs)} ms
              </span>
            )}
          </div>
        )}
      </div>

      <ExportToolbar
        mode={mode}
        onModeChange={onModeChange}
        engine={engine}
        onEngineChange={onEngineChange}
        isOnline={isOnline}
        text={text}
        fileName={fileName}
        disabled={isLoading}
      />

      {!isOnline && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-800">
          {t('offlineNetworkHint')}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <div className="relative flex-1">
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white/80 backdrop-blur-[1px]"
          >
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            <p className="text-xs font-medium text-slate-600">
              {ocrProgress !== null
                ? `${t('ocrOfflineProgress')} (${ocrProgress}%)...`
                : t('ocrLoadingMessage')}
            </p>
          </div>
        )}

        <textarea
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder={t('resultPlaceholder')}
          disabled={isLoading}
          aria-label={t('resultTitle')}
          className="h-full min-h-[260px] w-full resize-none bg-transparent p-4 font-mono text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none disabled:cursor-wait"
        />
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-1.5 text-xs text-slate-500">
        <span>
          {wordCount} {t('wordsCount')} · {charCount} {t('charsCount')}
        </span>
      </div>
    </section>
  );
}
