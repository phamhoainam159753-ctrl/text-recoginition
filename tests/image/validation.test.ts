import { describe, it, expect } from 'vitest';
import { validateImageFile } from '@/lib/image/validation';
import { MAX_IMAGE_SIZE_BYTES } from '@/types/ocr';
import {
  makeImageData,
  rotateImageData90,
  cropImageData,
} from '@/lib/image/canvas-utils';

function createMockFile(name: string, type: string, sizeBytes: number): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: sizeBytes });
  return file;
}

describe('validateImageFile', () => {
  it('accepts image/png, image/jpeg, and image/webp under 10MB', () => {
    expect(validateImageFile(createMockFile('a.png', 'image/png', 1024))).toEqual({
      valid: true,
    });
    expect(validateImageFile(createMockFile('b.jpg', 'image/jpeg', 500_000))).toEqual({
      valid: true,
    });
    expect(
      validateImageFile(createMockFile('c.webp', 'image/webp', MAX_IMAGE_SIZE_BYTES))
    ).toEqual({
      valid: true,
    });
  });

  it('rejects unsupported MIME types such as application/pdf with INVALID_FILE', () => {
    const pdf = createMockFile('doc.pdf', 'application/pdf', 2048);
    expect(validateImageFile(pdf)).toEqual({
      valid: false,
      errorCode: 'INVALID_FILE',
    });
  });

  it('rejects 11MB image/png with FILE_TOO_LARGE', () => {
    const oversized = createMockFile('huge.png', 'image/png', 11 * 1024 * 1024);
    expect(validateImageFile(oversized)).toEqual({
      valid: false,
      errorCode: 'FILE_TOO_LARGE',
    });
  });
});

describe('canvas-utils pure ImageData transforms', () => {
  it('rotates 2x3 ImageData 90 degrees clockwise and counter-clockwise', () => {
    // 2x3 image:
    // (0,0)=1, (1,0)=2
    // (0,1)=3, (1,1)=4
    // (0,2)=5, (1,2)=6
    const data = new Uint8ClampedArray([
      1, 0, 0, 255, 2, 0, 0, 255,
      3, 0, 0, 255, 4, 0, 0, 255,
      5, 0, 0, 255, 6, 0, 0, 255,
    ]);
    const input = makeImageData(data, 2, 3);

    const cw = rotateImageData90(input, 'cw');
    expect(cw.width).toBe(3);
    expect(cw.height).toBe(2);
    // CW: top row was left column bottom-to-top: 5, 3, 1
    expect(cw.data[0]).toBe(5);
    expect(cw.data[4]).toBe(3);
    expect(cw.data[8]).toBe(1);

    const ccw = rotateImageData90(cw, 'ccw');
    expect(ccw.width).toBe(2);
    expect(ccw.height).toBe(3);
    expect(Array.from(ccw.data)).toEqual(Array.from(input.data));
  });

  it('crops ImageData to a bounded rectangle', () => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    for (let i = 0; i < 16; i++) {
      data[i * 4] = i + 1;
      data[i * 4 + 3] = 255;
    }
    const input = makeImageData(data, 4, 4);
    const cropped = cropImageData(input, { x: 1, y: 1, width: 2, height: 2 });
    expect(cropped.width).toBe(2);
    expect(cropped.height).toBe(2);
    // (1,1)=6, (2,1)=7, (1,2)=10, (2,2)=11
    expect([
      cropped.data[0],
      cropped.data[4],
      cropped.data[8],
      cropped.data[12],
    ]).toEqual([6, 7, 10, 11]);
  });
});
