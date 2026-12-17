'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Loader2, ScanText } from 'lucide-react';
import type {
  DipPipelineConfig,
  DipPipelineResult,
  DipPresetId,
  BoundingBox,
} from '@/types/dip';
import type {
  OcrEngine,
  OcrErrorResponse,
  OcrHistoryItem,
  OcrMode,
  OcrResponse,
} from '@/types/ocr';
import { recognizeTextOffline } from '@/lib/ocr/offline-tesseract';
import { recognizeVietnameseHandwritingOffline } from '@/lib/ocr/offline-vietocr';
import { recognizeEnglishHandwritingOffline } from '@/lib/ocr/offline-trocr';
import { useI18n } from '@/lib/i18n';
import { DIP_PRESETS, getPresetConfig } from '@/lib/dip/presets';
import { runDipPipeline } from '@/lib/dip/pipeline';
import {
  createThumbnailDataUrl,
  cropImageData,
  imageDataToBlob,
  imageDataToDataUrl,
  loadImageToImageData,
  rotateImageData90,
} from '@/lib/image/canvas-utils';
import {
  clearHistory,
  deleteHistoryItem,
  listHistoryItems,
  saveHistoryItem,
  updateHistoryText,
} from '@/lib/storage/history-db';
import { Header } from '@/components/layout/Header';
import { ImageDropzone } from '@/components/input/ImageDropzone';
import { ImageEditor } from '@/components/input/ImageEditor';
import { PresetBar } from '@/components/dip/PresetBar';
import { DipLabPanel } from '@/components/dip/DipLabPanel';
import { BeforeAfterSlider } from '@/components/dip/BeforeAfterSlider';
import { HistogramChart } from '@/components/dip/HistogramChart';
import { ResultPanel } from '@/components/output/ResultPanel';
import { HistoryDrawer } from '@/components/history/HistoryDrawer';
import { PinGateModal } from '@/components/auth/PinGateModal';

const PIN_STORAGE_KEY = 'smart_ocr_access_pin';

export default function HomePage() {
  const { t } = useI18n();

  // Image & DIP state
  const [fileName, setFileName] = useState<string>('');
  const [rawImageData, setRawImageData] = useState<ImageData | null>(null);
  const [workingImageData, setWorkingImageData] = useState<ImageData | null>(null);
  const [dipConfig, setDipConfig] = useState<DipPipelineConfig>(() =>
    getPresetConfig('document')
  );
  const [dipResult, setDipResult] = useState<DipPipelineResult | null>(null);
  const [isLabMode, setIsLabMode] = useState<boolean>(false);
  const [showTextBoxes, setShowTextBoxes] = useState<boolean>(true);
  const [inputError, setInputError] = useState<string | null>(null);

  // OCR & Output state
  const [ocrMode, setOcrMode] = useState<OcrMode>('auto');
  const [ocrEngine, setOcrEngine] = useState<OcrEngine>('offline');
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [resultText, setResultText] = useState<string>('');
  const [isOcrLoading, setIsOcrLoading] = useState<boolean>(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrDurationMs, setOcrDurationMs] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncOnline = () => setIsOnline(window.navigator.onLine);
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  // History state
  const [historyItems, setHistoryItems] = useState<OcrHistoryItem[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [historySearch, setHistorySearch] = useState<string>('');

  // PIN gate state
  const [pinRequired, setPinRequired] = useState<boolean>(false);
  const [pinUnlocked, setPinUnlocked] = useState<boolean>(true);
  const [accessPin, setAccessPin] = useState<string>('');
  const [pinChecking, setPinChecking] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const verifyPinWithServer = useCallback(async (pin: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const checkPinStatus = async () => {
      try {
        const res = await fetch('/api/pin', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { required?: boolean };
        if (!active || !data.required) return;

        setPinRequired(true);
        const savedPin =
          typeof window !== 'undefined'
            ? window.localStorage.getItem(PIN_STORAGE_KEY) || ''
            : '';

        if (savedPin) {
          const valid = await verifyPinWithServer(savedPin);
          if (!active) return;
          if (valid) {
            setAccessPin(savedPin);
            setPinUnlocked(true);
            return;
          }
          window.localStorage.removeItem(PIN_STORAGE_KEY);
        }

        setPinUnlocked(false);
      } catch {
        // Ignore network errors on initial check; /api/ocr still enforces PIN server-side
      }
    };

    void checkPinStatus();
    return () => {
      active = false;
    };
  }, [verifyPinWithServer]);

  const handlePinSubmit = useCallback(
    async (pin: string) => {
      setPinChecking(true);
      setPinError(null);
      const valid = await verifyPinWithServer(pin);
      setPinChecking(false);

      if (valid) {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(PIN_STORAGE_KEY, pin);
        }
        setAccessPin(pin);
        setPinUnlocked(true);
      } else {
        setPinError(t('pinInvalid'));
      }
    },
    [verifyPinWithServer, t]
  );

  const refreshHistory = useCallback(async (query?: string) => {
    try {
      const items = await listHistoryItems(query);
      setHistoryItems(items);
    } catch {
      // Ignore IndexedDB unavailability in restricted environments
    }
  }, []);

  useEffect(() => {
    void refreshHistory(historySearch);
  }, [historySearch, refreshHistory]);

  // Run XLA pipeline (debounced ~80ms for smooth slider interaction)
  useEffect(() => {
    if (!workingImageData) {
      setDipResult(null);
      return;
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      const result = runDipPipeline(workingImageData, dipConfig);
      setDipResult(result);
    }, 80);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [workingImageData, dipConfig]);

  const beforeUrl = useMemo(
    () => (workingImageData ? imageDataToDataUrl(workingImageData) : ''),
    [workingImageData]
  );

  const afterUrl = useMemo(
    () =>
      dipResult
        ? imageDataToDataUrl(dipResult.processedImageData)
        : beforeUrl,
    [dipResult, beforeUrl]
  );

  const handleImageSelected = useCallback(async (file: File) => {
    setInputError(null);
    setOcrError(null);
    try {
      const { imageData } = await loadImageToImageData(file, 1600);
      setFileName(file.name || 'image.png');
      setRawImageData(imageData);
      setWorkingImageData(imageData);
      setActiveHistoryId(null);
      setOcrDurationMs(undefined);
    } catch {
      setInputError(t('errorInvalidFile'));
    }
  }, [t]);

  const handleValidationError = useCallback(
    (code: 'INVALID_FILE' | 'FILE_TOO_LARGE') => {
      setInputError(
        code === 'FILE_TOO_LARGE' ? t('errorFileTooLarge') : t('errorInvalidFile')
      );
    },
    [t]
  );

  const handleRotate = useCallback((dir: 'cw' | 'ccw') => {
    setWorkingImageData((prev) => (prev ? rotateImageData90(prev, dir) : null));
  }, []);

  const handleCropApply = useCallback((rect: BoundingBox) => {
    setWorkingImageData((prev) => (prev ? cropImageData(prev, rect) : null));
  }, []);

  const handleResetImage = useCallback(() => {
    if (rawImageData) {
      setWorkingImageData(rawImageData);
    }
  }, [rawImageData]);

  const handleClearImage = useCallback(() => {
    setRawImageData(null);
    setWorkingImageData(null);
    setDipResult(null);
    setFileName('');
    setInputError(null);
    setOcrError(null);
    setActiveHistoryId(null);
  }, []);

  const handleSelectPreset = useCallback(
    (id: Exclude<DipPresetId, 'custom'>) => {
      setDipConfig({ ...DIP_PRESETS[id] });
    },
    []
  );

  const handleResetDipLab = useCallback(() => {
    setDipConfig(getPresetConfig('document'));
  }, []);

  const mapApiErrorMessage = useCallback(
    (err?: OcrErrorResponse) => {
      if (!err) return t('errorOcrFailed');
      switch (err.errorCode) {
        case 'INVALID_FILE':
          return t('errorInvalidFile');
        case 'FILE_TOO_LARGE':
          return t('errorFileTooLarge');
        case 'MISSING_API_KEY':
          return t('errorMissingApiKey');
        case 'UNAUTHORIZED':
          return t('errorUnauthorized');
        default:
          return err.message || t('errorOcrFailed');
      }
    },
    [t]
  );

  const handleRecognizeOcr = useCallback(async () => {
    if (!workingImageData) return;

    const targetImageData =
      dipConfig.preset === 'original' || !dipResult
        ? workingImageData
        : dipResult.processedImageData;

    setIsOcrLoading(true);
    setOcrError(null);
    setOcrProgress(null);

    const effectiveEngine: OcrEngine =
      ocrEngine === 'online' && !isOnline ? 'offline' : ocrEngine;

    try {
      const blob = await imageDataToBlob(targetImageData, 'image/jpeg', 0.9);
      let data: OcrResponse;

      if (effectiveEngine === 'offline') {
        data = await recognizeTextOffline(blob, ocrMode, setOcrProgress);
      } else if (effectiveEngine === 'handwriting-vi') {
        data = await recognizeVietnameseHandwritingOffline(
          targetImageData,
          ocrMode,
          setOcrProgress
        );
      } else if (effectiveEngine === 'handwriting-en') {
        data = await recognizeEnglishHandwritingOffline(
          targetImageData,
          ocrMode,
          setOcrProgress
        );
      } else {
        const formData = new FormData();
        const uploadName =
          (fileName || 'processed').replace(/\.[^.]+$/, '') + '.jpg';
        formData.append(
          'image',
          new File([blob], uploadName, { type: 'image/jpeg' })
        );
        formData.append('mode', ocrMode);

        const headers: HeadersInit = {};
        if (accessPin) {
          headers['x-access-pin'] = accessPin;
        }

        try {
          const response = await fetch('/api/ocr', {
            method: 'POST',
            headers,
            body: formData,
          });

          if (!response.ok) {
            const errBody = (await response.json().catch(() => undefined)) as
              | OcrErrorResponse
              | undefined;
            if (response.status === 401) {
              if (typeof window !== 'undefined') {
                window.localStorage.removeItem(PIN_STORAGE_KEY);
              }
              setAccessPin('');
              setPinRequired(true);
              setPinUnlocked(false);
              setPinError(null);
            }
            setOcrError(mapApiErrorMessage(errBody));
            return;
          }

          data = (await response.json()) as OcrResponse;
        } catch {
          // Network unreachable during online request: seamlessly fall back to offline Tesseract OCR
          data = await recognizeTextOffline(blob, ocrMode, setOcrProgress);
        }
      }

      setResultText(data.text);
      setOcrDurationMs(data.durationMs);

      const newId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ocr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const historyItem: OcrHistoryItem = {
        id: newId,
        createdAt: Date.now(),
        fileName: fileName || 'image.png',
        thumbnailDataUrl: createThumbnailDataUrl(targetImageData, 160),
        mode: ocrMode,
        dipPreset: dipConfig.preset,
        text: data.text,
      };

      await saveHistoryItem(historyItem);
      setActiveHistoryId(newId);
      await refreshHistory(historySearch);
    } catch {
      setOcrError(
        effectiveEngine === 'offline' ? t('errorOcrFailed') : t('errorNetwork')
      );
    } finally {
      setIsOcrLoading(false);
      setOcrProgress(null);
    }
  }, [
    workingImageData,
    dipConfig.preset,
    dipResult,
    fileName,
    ocrMode,
    ocrEngine,
    isOnline,
    accessPin,
    mapApiErrorMessage,
    refreshHistory,
    historySearch,
    t,
  ]);

  const handleTextChange = useCallback(
    (nextText: string) => {
      setResultText(nextText);
      if (activeHistoryId) {
        void updateHistoryText(activeHistoryId, nextText).then(() =>
          refreshHistory(historySearch)
        );
      }
    },
    [activeHistoryId, refreshHistory, historySearch]
  );

  const handleSelectHistory = useCallback((item: OcrHistoryItem) => {
    setResultText(item.text);
    setFileName(item.fileName);
    setOcrMode(item.mode);
    setActiveHistoryId(item.id);
    setOcrError(null);
    setIsHistoryOpen(false);
  }, []);

  const handleDeleteHistory = useCallback(
    async (id: string) => {
      await deleteHistoryItem(id);
      if (activeHistoryId === id) {
        setActiveHistoryId(null);
      }
      await refreshHistory(historySearch);
    },
    [activeHistoryId, refreshHistory, historySearch]
  );

  const handleClearHistory = useCallback(async () => {
    await clearHistory();
    setActiveHistoryId(null);
    await refreshHistory(historySearch);
  }, [refreshHistory, historySearch]);

  const previewWidth = dipResult?.processedImageData.width ?? workingImageData?.width ?? 0;
  const previewHeight = dipResult?.processedImageData.height ?? workingImageData?.height ?? 0;

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        isLabMode={isLabMode}
        onToggleLabMode={setIsLabMode}
        historyCount={historyItems.length}
        onOpenHistory={() => setIsHistoryOpen(true)}
      />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Image Input, XLA Presets, Before/After & Editor */}
          <section className="flex flex-col gap-4 lg:col-span-6">
            {!workingImageData ? (
              <div className="flex flex-col gap-3">
                <ImageDropzone
                  onImageSelected={handleImageSelected}
                  onError={handleValidationError}
                />
                {inputError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                  >
                    {inputError}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <PresetBar
                  activePreset={dipConfig.preset}
                  onSelectPreset={handleSelectPreset}
                />

                <BeforeAfterSlider
                  beforeUrl={beforeUrl}
                  afterUrl={afterUrl}
                  width={previewWidth}
                  height={previewHeight}
                  textLineBoxes={dipResult?.textLineBoxes}
                  showTextBoxes={showTextBoxes && dipConfig.detectTextLines}
                />

                {dipResult && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex flex-wrap items-center gap-3">
                      {dipConfig.autoDeskew && (
                        <span>
                          {t('deskewAngleLabel')}:{' '}
                          <strong className="text-slate-900 dark:text-slate-200">
                            {dipResult.deskewAngleDeg.toFixed(1)}°
                          </strong>
                        </span>
                      )}
                      {dipConfig.detectTextLines && (
                        <span>
                          {t('textLinesCountLabel')}:{' '}
                          <strong className="text-slate-900 dark:text-slate-200">
                            {dipResult.textLineBoxes.length}
                          </strong>
                        </span>
                      )}
                    </div>

                    {dipConfig.detectTextLines && (
                      <button
                        type="button"
                        onClick={() => setShowTextBoxes((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {showTextBoxes ? (
                          <Eye className="h-3.5 w-3.5 text-blue-600" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                        {t('showTextBoxes')}
                      </button>
                    )}
                  </div>
                )}

                <ImageEditor
                  onRotate={handleRotate}
                  onCropApply={handleCropApply}
                  onReset={handleResetImage}
                  onClear={handleClearImage}
                  imageUrl={beforeUrl}
                  imageWidth={workingImageData.width}
                  imageHeight={workingImageData.height}
                />

                <button
                  type="button"
                  onClick={handleRecognizeOcr}
                  disabled={isOcrLoading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isOcrLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t('recognizingBtn')}
                    </>
                  ) : (
                    <>
                      <ScanText className="h-4 w-4" />
                      {t('recognizeBtn')}
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          {/* Right Column: Extracted Text & Export */}
          <section className="flex flex-col lg:col-span-6">
            <ResultPanel
              text={resultText}
              onTextChange={handleTextChange}
              mode={ocrMode}
              onModeChange={setOcrMode}
              engine={ocrEngine === 'online' && !isOnline ? 'offline' : ocrEngine}
              onEngineChange={setOcrEngine}
              isOnline={isOnline}
              ocrProgress={ocrProgress}
              fileName={fileName}
              isLoading={isOcrLoading}
              error={ocrError}
              dipDurationMs={dipResult?.durationMs}
              ocrDurationMs={ocrDurationMs}
            />
          </section>
        </div>

        {/* XLA Lab Mode Expansion */}
        {isLabMode && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <DipLabPanel
                config={dipConfig}
                onChange={setDipConfig}
                onReset={handleResetDipLab}
              />
            </div>
            <div className="lg:col-span-5">
              <HistogramChart
                histogramBefore={dipResult?.histogramBefore ?? []}
                histogramAfter={dipResult?.histogramAfter ?? []}
              />
            </div>
          </section>
        )}
      </main>

      <HistoryDrawer
        isOpen={isHistoryOpen}
        items={historyItems}
        onClose={() => setIsHistoryOpen(false)}
        onSelect={handleSelectHistory}
        onDelete={handleDeleteHistory}
        onClearAll={handleClearHistory}
        searchQuery={historySearch}
        onSearchChange={setHistorySearch}
      />

      <PinGateModal
        isOpen={ocrEngine === 'online' && isOnline && pinRequired && !pinUnlocked}
        isChecking={pinChecking}
        error={pinError}
        onSubmit={handlePinSubmit}
      />
    </div>
  );
}
