import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from '@/types/ocr';

export type ImageValidationResult =
  | { valid: true }
  | { valid: false; errorCode: 'INVALID_FILE' | 'FILE_TOO_LARGE' };

export function validateImageFile(file: File): ImageValidationResult {
  const isAllowedType = (ALLOWED_IMAGE_TYPES as readonly string[]).includes(
    file.type
  );
  if (!isAllowedType) {
    return { valid: false, errorCode: 'INVALID_FILE' };
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return { valid: false, errorCode: 'FILE_TOO_LARGE' };
  }

  return { valid: true };
}
