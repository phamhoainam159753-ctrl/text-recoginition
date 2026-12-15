'use client';

import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { DipPipelineConfig } from '@/types/dip';

export interface DipLabPanelProps {
  config: DipPipelineConfig;
  onChange: (next: DipPipelineConfig) => void;
  onReset: () => void;
}

export function DipLabPanel({ config, onChange, onReset }: DipLabPanelProps) {
  const { t } = useI18n();

  const update = (patch: Partial<DipPipelineConfig>) => {
    onChange({
      ...config,
      ...patch,
      preset: 'custom',
    });
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <SlidersHorizontal className="h-4 w-4 text-blue-600" />
          {t('labTitle')}
        </h3>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('labReset')}
        </button>
      </div>

      {/* Ch.5: Color Processing */}
      <section className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {t('ch5Title')}
        </h4>
        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
          <span>{t('whiteBalance')}</span>
          <input
            type="checkbox"
            checked={config.whiteBalance}
            onChange={(e) => update({ whiteBalance: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
        </label>
        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
          <span>{t('grayscale')}</span>
          <input
            type="checkbox"
            checked={config.grayscale}
            onChange={(e) => update({ grayscale: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
        </label>
      </section>

      {/* Ch.2: Point Processing */}
      <section className="space-y-2.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {t('ch2Title')}
        </h4>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
            <span>{t('gamma')}</span>
            <span className="font-mono">{config.gamma.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.5}
            step={0.1}
            value={config.gamma}
            onChange={(e) => update({ gamma: parseFloat(e.target.value) })}
            className="w-full accent-blue-600"
          />
        </div>

        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
          <span>{t('clahe')}</span>
          <input
            type="checkbox"
            checked={config.clahe}
            onChange={(e) => update({ clahe: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
        </label>

        {config.clahe && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
              <span>{t('claheClipLimit')}</span>
              <span className="font-mono">{config.claheClipLimit.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={5.0}
              step={0.2}
              value={config.claheClipLimit}
              onChange={(e) =>
                update({ claheClipLimit: parseFloat(e.target.value) })
              }
              className="w-full accent-blue-600"
            />
          </div>
        )}
      </section>

      {/* Ch.3: Spatial Filtering */}
      <section className="space-y-2.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {t('ch3Title')}
        </h4>
        <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
          <span>{t('denoise')}</span>
          <select
            value={config.denoise}
            onChange={(e) =>
              update({
                denoise: e.target.value as DipPipelineConfig['denoise'],
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="none">{t('denoiseNone')}</option>
            <option value="gaussian">{t('denoiseGaussian')}</option>
            <option value="median">{t('denoiseMedian')}</option>
          </select>
        </label>

        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
          <span>{t('sharpen')}</span>
          <input
            type="checkbox"
            checked={config.sharpen}
            onChange={(e) => update({ sharpen: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
        </label>

        {config.sharpen && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
              <span>{t('sharpenAmount')}</span>
              <span className="font-mono">{config.sharpenAmount.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.1}
              value={config.sharpenAmount}
              onChange={(e) =>
                update({ sharpenAmount: parseFloat(e.target.value) })
              }
              className="w-full accent-blue-600"
            />
          </div>
        )}
      </section>

      {/* Ch.6: Morphology */}
      <section className="space-y-2.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {t('ch6Title')}
        </h4>
        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
          <span>{t('removeShadow')}</span>
          <input
            type="checkbox"
            checked={config.removeShadow}
            onChange={(e) => update({ removeShadow: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
        </label>
        <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
          <span>{t('morphology')}</span>
          <select
            value={config.morphology}
            onChange={(e) =>
              update({
                morphology: e.target.value as DipPipelineConfig['morphology'],
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="none">{t('morphNone')}</option>
            <option value="open">{t('morphOpen')}</option>
            <option value="close">{t('morphClose')}</option>
          </select>
        </label>
      </section>

      {/* Ch.7: Segmentation & Geometry */}
      <section className="space-y-2.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {t('ch7Title')}
        </h4>
        <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
          <span>{t('threshold')}</span>
          <select
            value={config.threshold}
            onChange={(e) =>
              update({
                threshold: e.target.value as DipPipelineConfig['threshold'],
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="none">{t('thresholdNone')}</option>
            <option value="otsu">{t('thresholdOtsu')}</option>
            <option value="adaptive">{t('thresholdAdaptive')}</option>
          </select>
        </label>
        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
          <span>{t('autoDeskew')}</span>
          <input
            type="checkbox"
            checked={config.autoDeskew}
            onChange={(e) => update({ autoDeskew: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
        </label>
        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
          <span>{t('detectTextLines')}</span>
          <input
            type="checkbox"
            checked={config.detectTextLines}
            onChange={(e) => update({ detectTextLines: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
        </label>
      </section>
    </div>
  );
}
