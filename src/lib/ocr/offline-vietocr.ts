import * as ort from 'onnxruntime-web';
import type { OcrMode, OcrResponse } from '@/types/ocr';
import { cropTextLinesFromImageData } from './line-cropper';

const MODEL_BASE_PATH = '/models/vietocr';
const TARGET_HEIGHT = 32;
const MAX_LINE_WIDTH = 1024;
const MAX_DECODE_STEPS = 128;
const SOS_TOKEN_ID = BigInt(1);
const EOS_TOKEN_ID = BigInt(2);

interface VietOcrResources {
  encoder: ort.InferenceSession;
  decoder: ort.InferenceSession;
  vocab: string[];
}

let resourcesPromise: Promise<VietOcrResources> | null = null;

async function getVietOcrResources(): Promise<VietOcrResources> {
  if (!resourcesPromise) {
    resourcesPromise = (async () => {
      ort.env.wasm.wasmPaths = '/ort/';
      ort.env.wasm.numThreads = 1;

      const [vocabResp, encoder, decoder] = await Promise.all([
        fetch(`${MODEL_BASE_PATH}/vocab.txt`),
        ort.InferenceSession.create(`${MODEL_BASE_PATH}/encoder_fp16.onnx`, {
          executionProviders: ['wasm'],
        }),
        ort.InferenceSession.create(`${MODEL_BASE_PATH}/decoder_fp16.onnx`, {
          executionProviders: ['wasm'],
        }),
      ]);

      if (!vocabResp.ok) {
        throw new Error('Failed to load VietOCR vocabulary.');
      }

      const vocabText = await vocabResp.text();
      const vocab = vocabText.split(/\r?\n/);

      return { encoder, decoder, vocab };
    })().catch((err) => {
      resourcesPromise = null;
      throw err;
    });
  }

  return resourcesPromise;
}

function lineCanvasToTensor(canvas: HTMLCanvasElement): ort.Tensor {
  const aspectWidth = Math.round((TARGET_HEIGHT * canvas.width) / Math.max(1, canvas.height));
  const targetWidth = Math.max(TARGET_HEIGHT, Math.min(MAX_LINE_WIDTH, aspectWidth));

  const resized = document.createElement('canvas');
  resized.width = targetWidth;
  resized.height = TARGET_HEIGHT;
  const ctx = resized.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create 2D canvas context for VietOCR.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, TARGET_HEIGHT);
  ctx.drawImage(canvas, 0, 0, targetWidth, TARGET_HEIGHT);

  const { data } = ctx.getImageData(0, 0, targetWidth, TARGET_HEIGHT);
  const planeSize = TARGET_HEIGHT * targetWidth;
  const chw = new Float32Array(3 * planeSize);

  for (let i = 0; i < planeSize; i += 1) {
    const rgbaIdx = i * 4;
    chw[i] = data[rgbaIdx] / 255.0;
    chw[planeSize + i] = data[rgbaIdx + 1] / 255.0;
    chw[2 * planeSize + i] = data[rgbaIdx + 2] / 255.0;
  }

  return new ort.Tensor('float32', chw, [1, 3, TARGET_HEIGHT, targetWidth]);
}

function argmax(logits: Float32Array): number {
  let bestIdx = 0;
  let bestVal = logits[0] ?? -Infinity;
  for (let i = 1; i < logits.length; i += 1) {
    if (logits[i] > bestVal) {
      bestVal = logits[i];
      bestIdx = i;
    }
  }
  return bestIdx;
}

async function decodeLine(
  resources: VietOcrResources,
  canvas: HTMLCanvasElement
): Promise<string> {
  const imageTensor = lineCanvasToTensor(canvas);
  const encOut = await resources.encoder.run({ image: imageTensor });
  const memory = encOut.memory;

  const tokens: bigint[] = [SOS_TOKEN_ID];
  for (let step = 0; step < MAX_DECODE_STEPS; step += 1) {
    const tokenTensor = new ort.Tensor(
      'int64',
      BigInt64Array.from(tokens),
      [tokens.length, 1]
    );
    const decOut = await resources.decoder.run({
      tokens: tokenTensor,
      memory,
    });
    const logits = decOut.logits.data as Float32Array;
    const nextId = BigInt(argmax(logits));
    if (nextId === EOS_TOKEN_ID) {
      break;
    }
    tokens.push(nextId);
  }

  const chars: string[] = [];
  for (let i = 1; i < tokens.length; i += 1) {
    const idx = Number(tokens[i]);
    const token = resources.vocab[idx];
    if (token && token !== '<pad>' && token !== '<sos>' && token !== '<eos>') {
      chars.push(token);
    }
  }
  return chars.join('').trim();
}

export async function recognizeVietnameseHandwritingOffline(
  imageData: ImageData,
  mode: OcrMode,
  onProgress?: (progress: number) => void
): Promise<OcrResponse> {
  const startMs = Date.now();
  onProgress?.(5);

  const resources = await getVietOcrResources();
  const lines = cropTextLinesFromImageData(imageData);
  const results: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const text = await decodeLine(resources, lines[i].canvas);
    if (text.length > 0) {
      results.push(text);
    }
    onProgress?.(Math.min(99, Math.round(((i + 1) / Math.max(1, lines.length)) * 100)));
  }

  return {
    text: results.join('\n').trim(),
    mode,
    durationMs: Date.now() - startMs,
    model: 'vietocr-handwriting-onnx (offline)',
  };
}
