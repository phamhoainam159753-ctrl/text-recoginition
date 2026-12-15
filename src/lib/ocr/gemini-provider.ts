import { GoogleGenAI } from '@google/genai';
import type { OcrResponse } from '@/types/ocr';
import { getOcrPrompt } from './prompts';
import type { OcrInput, OcrProvider } from './provider';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export class GeminiOcrProvider implements OcrProvider {
  private readonly ai: GoogleGenAI;
  private readonly model: string;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    this.model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  }

  async extractText(input: OcrInput): Promise<OcrResponse> {
    const startMs = Date.now();
    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: [
        {
          inlineData: {
            data: input.buffer.toString('base64'),
            mimeType: input.mimeType,
          },
        },
        getOcrPrompt(input.mode),
      ],
    });
    const durationMs = Date.now() - startMs;

    return {
      text: response.text ?? '',
      mode: input.mode,
      durationMs,
      model: this.model,
    };
  }
}

let providerFactoryOverride: (() => OcrProvider) | null = null;

export function setOcrProviderFactory(factory: (() => OcrProvider) | null): void {
  providerFactoryOverride = factory;
}

export function createOcrProvider(): OcrProvider {
  return providerFactoryOverride ? providerFactoryOverride() : new GeminiOcrProvider();
}
