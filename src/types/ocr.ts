import type { DipPresetId } from './dip';

export type OcrMode = 'auto' | 'plain' | 'structured';
export type OcrEngine = 'offline' | 'handwriting-vi' | 'handwriting-en' | 'online';
export type Locale = 'vi' | 'en';

export type OcrErrorCode =
  | 'INVALID_FILE'
  | 'FILE_TOO_LARGE'
  | 'MISSING_API_KEY'
  | 'OCR_FAILED'
  | 'UNAUTHORIZED';

export const ALLOWED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;

export interface OcrResponse {
  text: string;
  mode: OcrMode;
  durationMs: number;
  model: string;
}

export interface OcrErrorResponse {
  errorCode: OcrErrorCode;
  message: string;
}

export interface OcrHistoryItem {
  id: string;
  createdAt: number;
  fileName: string;
  thumbnailDataUrl: string;
  mode: OcrMode;
  dipPreset: DipPresetId;
  text: string;
}
