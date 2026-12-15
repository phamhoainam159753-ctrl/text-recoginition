import type { OcrMode, OcrResponse } from '@/types/ocr';

export interface OcrInput {
  buffer: Buffer;
  mimeType: string;
  mode: OcrMode;
}

export interface OcrProvider {
  extractText(input: OcrInput): Promise<OcrResponse>;
}
