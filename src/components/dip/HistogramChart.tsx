'use client';

import React from 'react';
import { useI18n } from '@/lib/i18n';

export interface HistogramChartProps {
  histogramBefore: number[];
  histogramAfter: number[];
}

function buildHistogramPath(
  bins: number[],
  width: number,
  height: number
): string {
  if (bins.length === 0) return '';
  const maxVal = Math.max(...bins, 1);
  const stepX = width / Math.max(bins.length - 1, 1);

  const points = bins.map((val, index) => {
    const x = (index * stepX).toFixed(2);
    const y = (height - (Math.max(0, val) / maxVal) * (height - 4)).toFixed(2);
    return `${index === 0 ? 'M' : 'L'}${x},${y}`;
  });

  return `${points.join(' ')} L${width},${height} L0,${height} Z`;
}

export function HistogramChart({
  histogramBefore,
  histogramAfter,
}: HistogramChartProps) {
  const { t } = useI18n();
  const isEmpty = histogramBefore.length === 0 && histogramAfter.length === 0;

  const svgWidth = 256;
  const svgHeight = 88;
  const beforePath = buildHistogramPath(histogramBefore, svgWidth, svgHeight);
  const afterPath = buildHistogramPath(histogramAfter, svgWidth, svgHeight);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {t('histogramTitle')}
        </span>

        {!isEmpty && (
          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              {t('histogramBefore')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              {t('histogramAfter')}
            </span>
          </div>
        )}
      </div>

      {isEmpty ? (
        <div className="flex h-24 items-center justify-center rounded-lg bg-slate-50 text-xs text-slate-400 dark:bg-slate-950/60">
          {t('histogramEmpty')}
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="none"
          className="h-24 w-full rounded-lg bg-slate-50 dark:bg-slate-950/60"
          role="img"
          aria-label={t('histogramTitle')}
        >
          {beforePath && (
            <path
              d={beforePath}
              fill="rgba(148, 163, 184, 0.35)"
              stroke="#94a3b8"
              strokeWidth="1"
            />
          )}
          {afterPath && (
            <path
              d={afterPath}
              fill="rgba(37, 99, 235, 0.28)"
              stroke="#2563eb"
              strokeWidth="1.2"
            />
          )}
        </svg>
      )}
    </div>
  );
}
