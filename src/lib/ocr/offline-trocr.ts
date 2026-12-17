import type { OcrMode, OcrResponse } from '@/types/ocr';
import { cropTextLinesFromImageData } from './line-cropper';

const TROCR_MODEL_ID = 'Xenova/trocr-small-handwritten';

type TrocrPipelineFn = (
  image: string,
  options?: Record<string, unknown>
) => Promise<Array<{ generated_text?: string }>>;

let trocrPipelinePromise: Promise<TrocrPipelineFn> | null = null;

async function getTrocrPipeline(): Promise<TrocrPipelineFn> {
  if (!trocrPipelinePromise) {
    trocrPipelinePromise = (async () => {
      const { env, pipeline } = await import('@huggingface/transformers');
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      if (env.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.wasmPaths = '/ort/';
        env.backends.onnx.wasm.numThreads = 1;
      }

      const pipe = await pipeline('image-to-text', TROCR_MODEL_ID);
      return pipe as unknown as TrocrPipelineFn;
    })().catch((err) => {
      trocrPipelinePromise = null;
      throw err;
    });
  }

  return trocrPipelinePromise;
}

export async function recognizeEnglishHandwritingOffline(
  imageData: ImageData,
  mode: OcrMode,
  onProgress?: (progress: number) => void
): Promise<OcrResponse> {
  const startMs = Date.now();
  onProgress?.(5);

  const pipe = await getTrocrPipeline();
  const lines = cropTextLinesFromImageData(imageData);
  const results: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const dataUrl = lines[i].canvas.toDataURL('image/png');
    const output = await pipe(dataUrl);
    const text = (output?.[0]?.generated_text ?? '').trim();
    if (text.length > 0) {
      results.push(text);
    }
    onProgress?.(Math.min(99, Math.round(((i + 1) / Math.max(1, lines.length)) * 100)));
  }

  return {
    text: results.join('\n').trim(),
    mode,
    durationMs: Date.now() - startMs,
    model: 'trocr-small-handwritten (offline)',
  };
}
