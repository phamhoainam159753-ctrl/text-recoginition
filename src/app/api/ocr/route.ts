import { NextResponse } from 'next/server';

export const maxDuration = 60;
import { verifyAccessPin } from '@/lib/auth/pin';
import { createOcrProvider } from '@/lib/ocr/gemini-provider';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  type OcrErrorResponse,
  type OcrMode,
} from '@/types/ocr';

const VALID_MODES = new Set<OcrMode>(['auto', 'plain', 'structured']);
const ALLOWED_MIME_SET = new Set<string>(ALLOWED_IMAGE_TYPES);

function normalizeMode(rawMode: FormDataEntryValue | null): OcrMode {
  if (typeof rawMode === 'string' && VALID_MODES.has(rawMode as OcrMode)) {
    return rawMode as OcrMode;
  }
  return 'auto';
}

function errorJson(body: OcrErrorResponse, status: number): NextResponse<OcrErrorResponse> {
  return NextResponse.json(body, { status });
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifyAccessPin(request.headers.get('x-access-pin'))) {
    return errorJson(
      {
        errorCode: 'UNAUTHORIZED',
        message: 'Invalid or missing access PIN.',
      },
      401
    );
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return errorJson(
      {
        errorCode: 'MISSING_API_KEY',
        message: 'Server OCR API key is not configured.',
      },
      500
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorJson(
      {
        errorCode: 'INVALID_FILE',
        message: 'Request must be valid multipart form data.',
      },
      400
    );
  }

  const image = formData.get('image');
  if (!(image instanceof Blob) || !ALLOWED_MIME_SET.has(image.type)) {
    return errorJson(
      {
        errorCode: 'INVALID_FILE',
        message: 'Please provide a valid PNG, JPEG, or WebP image file.',
      },
      400
    );
  }

  if (image.size > MAX_IMAGE_SIZE_BYTES) {
    return errorJson(
      {
        errorCode: 'FILE_TOO_LARGE',
        message: 'Image file exceeds the maximum allowed size of 10 MB.',
      },
      413
    );
  }

  const mode = normalizeMode(formData.get('mode'));

  try {
    const buffer = Buffer.from(await image.arrayBuffer());
    const provider = createOcrProvider();
    const result = await provider.extractText({
      buffer,
      mimeType: image.type,
      mode,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error(
      '[api/ocr] OCR failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return errorJson(
      {
        errorCode: 'OCR_FAILED',
        message: 'Failed to extract text from the image.',
      },
      500
    );
  }
}
