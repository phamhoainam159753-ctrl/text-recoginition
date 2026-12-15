'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, FileDown, FileText } from 'lucide-react';
import type { OcrMode } from '@/types/ocr';
import { useI18n, type I18nKey } from '@/lib/i18n';
import {
  buildExportFilename,
  copyTextToClipboard,
  downloadTextFile,
  type ExportExtension,
} from '@/lib/export/text-export';

interface ExportToolbarProps {
  mode: OcrMode;
  onModeChange: (m: OcrMode) => void;
  text: string;
  fileName: string;
  disabled?: boolean;
}

const OCR_MODES: ReadonlyArray<{ value: OcrMode; labelKey: I18nKey }> = [
  { value: 'auto', labelKey: 'ocrModeAuto' },
  { value: 'plain', labelKey: 'ocrModePlain' },
  { value: 'structured', labelKey: 'ocrModeStructured' },
];

export function ExportToolbar({
  mode,
  onModeChange,
  text,
  fileName,
  disabled = false,
}: ExportToolbarProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const hasText = text.trim().length > 0;
  const actionsDisabled = disabled || !hasText;

  const handleCopy = async () => {
    if (actionsDisabled) {
      return;
    }
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    }
  };

  const handleDownload = (ext: ExportExtension) => {
    if (actionsDisabled) {
      return;
    }
    const targetName = buildExportFilename(fileName, ext);
    downloadTextFile(text, targetName, ext);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
      <div className="flex items-center gap-2">
        <label
          htmlFor="ocr-mode-select"
          className="text-xs font-medium text-slate-600"
        >
          {t('ocrModeLabel')}
        </label>
        <select
          id="ocr-mode-select"
          value={mode}
          onChange={(e) => onModeChange(e.target.value as OcrMode)}
          disabled={disabled}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {OCR_MODES.map((item) => (
            <option key={item.value} value={item.value}>
              {t(item.labelKey)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleCopy}
          disabled={actionsDisabled}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span className="text-emerald-700">{t('copiedText')}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>{t('copyText')}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => handleDownload('txt')}
          disabled={actionsDisabled}
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>{t('downloadTxt')}</span>
        </button>

        <button
          type="button"
          onClick={() => handleDownload('md')}
          disabled={actionsDisabled}
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FileDown className="h-3.5 w-3.5" />
          <span>{t('downloadMd')}</span>
        </button>
      </div>
    </div>
  );
}
