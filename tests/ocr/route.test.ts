// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/ocr/route';
import { setOcrProviderFactory } from '@/lib/ocr/gemini-provider';
import { MAX_IMAGE_SIZE_BYTES, type OcrResponse } from '@/types/ocr';

function makeFormDataRequest(formData: FormData): Request {
  return new Request('http://localhost:3000/api/ocr', {
    method: 'POST',
    body: formData,
  });
}

describe('POST /api/ocr', () => {
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalAccessPin = process.env.APP_ACCESS_PIN;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-secret-key-do-not-leak';
    delete process.env.APP_ACCESS_PIN;
  });

  afterEach(() => {
    setOcrProviderFactory(null);
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
    if (originalAccessPin === undefined) {
      delete process.env.APP_ACCESS_PIN;
    } else {
      process.env.APP_ACCESS_PIN = originalAccessPin;
    }
    vi.restoreAllMocks();
  });

  it('returns 500 MISSING_API_KEY when GEMINI_API_KEY is unset', async () => {
    delete process.env.GEMINI_API_KEY;

    const formData = new FormData();
    formData.append('image', new File(['abc'], 'test.png', { type: 'image/png' }));

    const response = await POST(makeFormDataRequest(formData));
    expect(response.status).toBe(500);

    const body = await response.json();
    expect(body.errorCode).toBe('MISSING_API_KEY');
    expect(typeof body.message).toBe('string');
  });

  it('returns 400 INVALID_FILE when image is missing', async () => {
    const formData = new FormData();
    const response = await POST(makeFormDataRequest(formData));
    expect(response.status).toBe(400);

    const body = await response.json();
    expect(body.errorCode).toBe('INVALID_FILE');
  });

  it('returns 400 INVALID_FILE when MIME type is application/pdf', async () => {
    const formData = new FormData();
    formData.append('image', new File(['%PDF-1.4'], 'doc.pdf', { type: 'application/pdf' }));

    const response = await POST(makeFormDataRequest(formData));
    expect(response.status).toBe(400);

    const body = await response.json();
    expect(body.errorCode).toBe('INVALID_FILE');
  });

  it('returns 413 FILE_TOO_LARGE when file size exceeds MAX_IMAGE_SIZE_BYTES', async () => {
    const oversized = new Uint8Array(MAX_IMAGE_SIZE_BYTES + 1);
    const formData = new FormData();
    formData.append('image', new File([oversized], 'big.png', { type: 'image/png' }));

    const response = await POST(makeFormDataRequest(formData));
    expect(response.status).toBe(413);

    const body = await response.json();
    expect(body.errorCode).toBe('FILE_TOO_LARGE');
  });

  it('returns 200 with OcrResponse when provider mock succeeds', async () => {
    const mockResult: OcrResponse = {
      text: 'Xin chào Việt Nam',
      mode: 'structured',
      durationMs: 42,
      model: 'gemini-2.5-flash',
    };
    const extractText = vi.fn().mockResolvedValue(mockResult);
    setOcrProviderFactory(() => ({ extractText }));

    const formData = new FormData();
    formData.append('image', new File(['fake-png-bytes'], 'note.png', { type: 'image/png' }));
    formData.append('mode', 'structured');

    const response = await POST(makeFormDataRequest(formData));
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body).toEqual(mockResult);
    expect(extractText).toHaveBeenCalledTimes(1);
    expect(extractText.mock.calls[0][0]).toMatchObject({
      mimeType: 'image/png',
      mode: 'structured',
    });
    expect(Buffer.isBuffer(extractText.mock.calls[0][0].buffer)).toBe(true);
  });

  it('defaults mode to auto when omitted or invalid', async () => {
    const extractText = vi.fn().mockResolvedValue({
      text: 'Auto text',
      mode: 'auto',
      durationMs: 10,
      model: 'gemini-2.5-flash',
    });
    setOcrProviderFactory(() => ({ extractText }));

    const formData = new FormData();
    formData.append('image', new File(['img'], 'a.webp', { type: 'image/webp' }));
    formData.append('mode', 'unknown-mode');

    const response = await POST(makeFormDataRequest(formData));
    expect(response.status).toBe(200);
    expect(extractText.mock.calls[0][0].mode).toBe('auto');
  });

  it('returns 500 OCR_FAILED without leaking secrets when provider throws', async () => {
    const extractText = vi
      .fn()
      .mockRejectedValue(new Error('Upstream failed with key test-secret-key-do-not-leak'));
    setOcrProviderFactory(() => ({ extractText }));

    const formData = new FormData();
    formData.append('image', new File(['img'], 'a.jpg', { type: 'image/jpeg' }));

    const response = await POST(makeFormDataRequest(formData));
    expect(response.status).toBe(500);

    const body = await response.json();
    expect(body.errorCode).toBe('OCR_FAILED');
    expect(body.message).not.toContain('test-secret-key-do-not-leak');
  });

  it('returns 401 UNAUTHORIZED when APP_ACCESS_PIN is set and header is missing or wrong', async () => {
    process.env.APP_ACCESS_PIN = '2468';

    const formDataMissing = new FormData();
    formDataMissing.append('image', new File(['img'], 'a.jpg', { type: 'image/jpeg' }));
    const resMissing = await POST(makeFormDataRequest(formDataMissing));
    expect(resMissing.status).toBe(401);
    const bodyMissing = await resMissing.json();
    expect(bodyMissing.errorCode).toBe('UNAUTHORIZED');

    const formDataWrong = new FormData();
    formDataWrong.append('image', new File(['img'], 'a.jpg', { type: 'image/jpeg' }));
    const reqWrong = new Request('http://localhost:3000/api/ocr', {
      method: 'POST',
      headers: { 'x-access-pin': '0000' },
      body: formDataWrong,
    });
    const resWrong = await POST(reqWrong);
    expect(resWrong.status).toBe(401);
  });

  it('allows OCR when APP_ACCESS_PIN matches x-access-pin header', async () => {
    process.env.APP_ACCESS_PIN = '2468';
    const extractText = vi.fn().mockResolvedValue({
      text: 'Unlocked',
      mode: 'auto',
      durationMs: 12,
      model: 'gemini-2.5-flash',
    });
    setOcrProviderFactory(() => ({ extractText }));

    const formData = new FormData();
    formData.append('image', new File(['img'], 'a.jpg', { type: 'image/jpeg' }));
    const req = new Request('http://localhost:3000/api/ocr', {
      method: 'POST',
      headers: { 'x-access-pin': '2468' },
      body: formData,
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.text).toBe('Unlocked');
  });
});
