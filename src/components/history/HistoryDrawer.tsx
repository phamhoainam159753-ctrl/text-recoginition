'use client';

import React, { useEffect, useState } from 'react';
import { Clock, FileText, History, Search, Trash2, X } from 'lucide-react';
import { useI18n, type I18nKey } from '@/lib/i18n';
import type { DipPresetId } from '@/types/dip';
import type { OcrHistoryItem } from '@/types/ocr';

export interface HistoryDrawerProps {
  isOpen: boolean;
  items: OcrHistoryItem[];
  onClose: () => void;
  onSelect: (item: OcrHistoryItem) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

const PRESET_LABEL_KEYS: Record<DipPresetId, I18nKey> = {
  original: 'presetOriginal',
  document: 'presetDocument',
  'remove-shadow': 'presetRemoveShadow',
  'low-light': 'presetLowLight',
  binarize: 'presetBinarize',
  custom: 'presetCustom',
};

export function HistoryDrawer({
  isOpen,
  items,
  onClose,
  onSelect,
  onDelete,
  onClearAll,
  searchQuery,
  onSearchChange,
}: HistoryDrawerProps) {
  const { locale, t } = useI18n();
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmingClear(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const formatTimestamp = (timestamp: number) => {
    try {
      return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date(timestamp));
    } catch {
      return new Date(timestamp).toLocaleString();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t('historyTitle')}
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
          <div className="flex items-center gap-2 text-slate-900">
            <History className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold">{t('historyTitle')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('historyClose')}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="border-b border-slate-100 px-4 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('historySearchPlaceholder')}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={t('historyClose')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center px-4">
              <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-400">
                <FileText className="h-6 w-6" />
              </div>
              <p className="text-sm text-slate-500">
                {searchQuery.trim() ? t('historyNoMatches') : t('historyEmpty')}
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                onClick={() => onSelect(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item);
                  }
                }}
                role="button"
                tabIndex={0}
                className="group relative flex gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-all hover:border-indigo-300 hover:bg-indigo-50/30 hover:shadow-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                {/* Thumbnail */}
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
                  {item.thumbnailDataUrl ? (
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.fileName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <FileText className="h-6 w-6 text-slate-400" />
                  )}
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {item.fileName}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.id);
                      }}
                      aria-label={t('historyDelete')}
                      title={t('historyDelete')}
                      className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatTimestamp(item.createdAt)}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                      {t(PRESET_LABEL_KEYS[item.dipPreset] ?? 'presetCustom')}
                    </span>
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 leading-relaxed">
                    {item.text || '—'}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
            {confirmingClear ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-rose-700">
                  {t('historyConfirmClear')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingClear(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    {t('historyCancelClear')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingClear(false);
                      onClearAll();
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 transition-colors"
                  >
                    {t('historyClearAll')}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingClear(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('historyClearAll')}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
