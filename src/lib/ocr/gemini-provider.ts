import { GoogleGenAI } from '@google/genai';
import type { OcrResponse } from '@/types/ocr';
import { getOcrPrompt } from './prompts';
import type { OcrInput, OcrProvider } from './provider';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.5-flash',
];

function isFallbackEligibleError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = (err as { status?: unknown }).status;
    if (status === 503 || status === 429 || status === 404) {
      return true;
    }
  }
  const message = err instanceof Error ? err.message : String(err ?? '');
  return /UNAVAILABLE|high demand|overloaded|not found|RESOURCE_EXHAUSTED/i.test(message);
}

export class GeminiOcrProvider implements OcrProvider {
  private readonly ai: GoogleGenAI;
  private readonly modelsToTry: string[];

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const primaryModel = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
    this.modelsToTry = Array.from(
      new Set([primaryModel, ...FALLBACK_GEMINI_MODELS].filter(Boolean))
    );
  }

  async extractText(input: OcrInput): Promise<OcrResponse> {
    const startMs = Date.now();
    const contents = [
      {
        inlineData: {
          data: input.buffer.toString('base64'),
          mimeType: input.mimeType,
        },
      },
      getOcrPrompt(input.mode),
    ];

    let lastError: unknown;
    for (let i = 0; i < this.modelsToTry.length; i += 1) {
      const model = this.modelsToTry[i];
      try {
        const response = await this.ai.models.generateContent({
          model,
          contents,
        });
        const durationMs = Date.now() - startMs;

        return {
          text: response.text ?? '',
          mode: input.mode,
          durationMs,
          model,
        };
      } catch (err) {
        lastError = err;
        const hasNext = i < this.modelsToTry.length - 1;
        if (hasNext && isFallbackEligibleError(err)) {
          console.warn(
            `[GeminiOcrProvider] Model "${model}" unavailable, falling back to next model.`
          );
          continue;
        }
        throw err;
      }
    }

    throw lastError;
  }
}

let providerFactoryOverride: (() => OcrProvider) | null = null;

export function setOcrProviderFactory(factory: (() => OcrProvider) | null): void {
  providerFactoryOverride = factory;
}

export function createOcrProvider(): OcrProvider {
  return providerFactoryOverride ? providerFactoryOverride() : new GeminiOcrProvider();
}
