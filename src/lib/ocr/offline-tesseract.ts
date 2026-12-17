import { createWorker, PSM, type Worker } from 'tesseract.js';
import type { OcrMode, OcrResponse } from '@/types/ocr';

let workerPromise: Promise<Worker> | null = null;
let progressListener: ((progress: number) => void) | null = null;

async function getOfflineWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker(['vie', 'eng'], 1, {
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract',
      langPath: '/tesseract/lang-data',
      workerBlobURL: false,
      logger: (msg) => {
        if (
          msg.status === 'recognizing text' &&
          typeof msg.progress === 'number' &&
          progressListener
        ) {
          progressListener(Math.round(msg.progress * 100));
        }
      },
    }).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

export async function recognizeTextOffline(
  image: Blob,
  mode: OcrMode,
  onProgress?: (progress: number) => void
): Promise<OcrResponse> {
  const startMs = Date.now();
  progressListener = onProgress ?? null;

  try {
    const worker = await getOfflineWorker();
    await worker.setParameters({
      tessedit_pageseg_mode:
        mode === 'structured' ? PSM.SINGLE_BLOCK : PSM.AUTO,
      preserve_interword_spaces: mode === 'structured' ? '1' : '0',
    });

    const { data } = await worker.recognize(image);
    const cleanedText = (data.text ?? '').trim();

    return {
      text: cleanedText,
      mode,
      durationMs: Date.now() - startMs,
      model: 'tesseract-offline (vie+eng)',
    };
  } finally {
    progressListener = null;
  }
}

export async function terminateOfflineWorker(): Promise<void> {
  if (!workerPromise) {
    return;
  }
  const pending = workerPromise;
  workerPromise = null;
  try {
    const worker = await pending;
    await worker.terminate();
  } catch {
    // Ignore cleanup errors if worker failed during initialization
  }
}
