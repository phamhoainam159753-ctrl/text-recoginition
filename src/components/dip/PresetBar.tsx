'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';
import { useI18n, type I18nKey } from '@/lib/i18n';
import type { DipPresetId } from '@/types/dip';

type SelectablePresetId = Exclude<DipPresetId, 'custom'>;

const PRESET_ITEMS: { id: SelectablePresetId; labelKey: I18nKey }[] = [
  { id: 'original', labelKey: 'presetOriginal' },
  { id: 'document', labelKey: 'presetDocument' },
  { id: 'remove-shadow', labelKey: 'presetRemoveShadow' },
  { id: 'low-light', labelKey: 'presetLowLight' },
  { id: 'binarize', labelKey: 'presetBinarize' },
];

export interface PresetBarProps {
  activePreset: DipPresetId;
  onSelectPreset: (id: SelectablePresetId) => void;
}

export function PresetBar({ activePreset, onSelectPreset }: PresetBarProps) {
  const { t } = useI18n();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-blue-500" />
          {t('presetsTitle')}
        </span>
        {activePreset === 'custom' && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
            {t('presetCustom')}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t('presetsTitle')}>
        {PRESET_ITEMS.map(({ id, labelKey }) => {
          const isActive = activePreset === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectPreset(id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t(labelKey)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
