'use client';

import React, { useRef, useState } from 'react';
import ReactCrop, { type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import {
  Check,
  Crop as CropIcon,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { BoundingBox } from '@/types/dip';

export interface ImageEditorProps {
  onRotate: (dir: 'cw' | 'ccw') => void;
  onCropApply: (rect: BoundingBox) => void;
  onReset: () => void;
  onClear: () => void;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
}

export function ImageEditor({
  onRotate,
  onCropApply,
  onReset,
  onClear,
  imageUrl,
  imageWidth,
  imageHeight,
}: ImageEditorProps) {
  const { t } = useI18n();
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [crop, setCrop] = useState<Crop>();

  const handleStartCrop = () => {
    setCrop({
      unit: '%',
      x: 10,
      y: 10,
      width: 80,
      height: 80,
    });
    setIsCropping(true);
  };

  const handleCancelCrop = () => {
    setIsCropping(false);
    setCrop(undefined);
  };

  const handleApplyCrop = () => {
    if (!crop || !crop.width || !crop.height) {
      handleCancelCrop();
      return;
    }

    let rect: BoundingBox;
    if (crop.unit === '%') {
      rect = {
        x: Math.round((crop.x / 100) * imageWidth),
        y: Math.round((crop.y / 100) * imageHeight),
        width: Math.max(1, Math.round((crop.width / 100) * imageWidth)),
        height: Math.max(1, Math.round((crop.height / 100) * imageHeight)),
      };
    } else {
      const renderedW = imgRef.current?.width || imageWidth;
      const renderedH = imgRef.current?.height || imageHeight;
      const scaleX = imageWidth / renderedW;
      const scaleY = imageHeight / renderedH;
      rect = {
        x: Math.round(crop.x * scaleX),
        y: Math.round(crop.y * scaleY),
        width: Math.max(1, Math.round(crop.width * scaleX)),
        height: Math.max(1, Math.round(crop.height * scaleY)),
      };
    }

    onCropApply(rect);
    setIsCropping(false);
    setCrop(undefined);
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onRotate('ccw')}
          disabled={isCropping}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('rotateLeft')}
        </button>

        <button
          type="button"
          onClick={() => onRotate('cw')}
          disabled={isCropping}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCw className="h-3.5 w-3.5" />
          {t('rotateRight')}
        </button>

        {!isCropping ? (
          <button
            type="button"
            onClick={handleStartCrop}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <CropIcon className="h-3.5 w-3.5" />
            {t('cropStart')}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handleApplyCrop}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
            >
              <Check className="h-3.5 w-3.5" />
              {t('cropApply')}
            </button>
            <button
              type="button"
              onClick={handleCancelCrop}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
              {t('cropCancel')}
            </button>
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            disabled={isCropping}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Undo2 className="h-3.5 w-3.5" />
            {t('resetEdits')}
          </button>

          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t('clearImage')}
          </button>
        </div>
      </div>

      {isCropping && (
        <div className="flex justify-center overflow-hidden rounded-lg bg-slate-100 p-2 dark:bg-slate-950">
          <ReactCrop crop={crop} onChange={(c) => setCrop(c)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={imageUrl}
              alt="Crop preview"
              className="max-h-96 w-auto object-contain"
            />
          </ReactCrop>
        </div>
      )}
    </div>
  );
}
