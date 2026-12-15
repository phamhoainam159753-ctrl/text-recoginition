'use client';

import React, { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import type { BoundingBox } from '@/types/dip';

export interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  width: number;
  height: number;
  textLineBoxes?: BoundingBox[];
  showTextBoxes?: boolean;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  width,
  height,
  textLineBoxes = [],
  showTextBoxes = false,
}: BeforeAfterSliderProps) {
  const { t } = useI18n();
  const [position, setPosition] = useState(50);

  return (
    <div className="flex flex-col gap-2">
      <div className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
        {/* After image (base layer) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={afterUrl}
          alt={t('afterLabel')}
          className="block max-h-[480px] w-full object-contain select-none"
        />

        {/* Before image (clipped left side) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={beforeUrl}
            alt={t('beforeLabel')}
            className="block h-full w-full object-contain select-none"
          />
        </div>

        {/* Optional text-line bounding boxes overlay */}
        {showTextBoxes && textLineBoxes.length > 0 && width > 0 && height > 0 && (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid meet"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {textLineBoxes.map((box, index) => (
              <rect
                key={`${box.x}-${box.y}-${index}`}
                x={box.x}
                y={box.y}
                width={box.width}
                height={box.height}
                fill="rgba(37, 99, 235, 0.12)"
                stroke="#2563eb"
                strokeWidth={Math.max(1, Math.round(Math.max(width, height) / 400))}
              />
            ))}
          </svg>
        )}

        {/* Divider line */}
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_6px_rgba(0,0,0,0.45)]"
          style={{ left: `${position}%` }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-slate-300 bg-white text-[10px] font-bold text-slate-700 shadow">
            ↔
          </div>
        </div>

        {/* Labels */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">
          {t('beforeLabel')}
        </span>
        <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-md bg-blue-600/85 px-2 py-0.5 text-[11px] font-medium text-white">
          {t('afterLabel')}
        </span>

        {/* Interactive range input */}
        <input
          type="range"
          min={0}
          max={100}
          value={position}
          aria-label={t('sliderCompareLabel')}
          onChange={(e) => setPosition(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
    </div>
  );
}
