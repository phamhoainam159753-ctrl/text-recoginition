import type { BoundingBox } from '@/types/dip';

export function makeImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number
): ImageData {
  const copy = new Uint8ClampedArray(data);
  if (typeof globalThis.ImageData !== 'undefined') {
    return new globalThis.ImageData(copy, width, height);
  }
  return {
    data: copy,
    width,
    height,
    colorSpace: 'srgb',
  } as ImageData;
}

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context');
  }
  return { canvas, ctx };
}

export async function loadImageToImageData(
  source: File | Blob,
  maxDimension = 2048
): Promise<{ imageData: ImageData; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(source);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to decode image'));
      image.src = objectUrl;
    });

    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    const scale =
      maxDimension > 0 && Math.max(naturalW, naturalH) > maxDimension
        ? maxDimension / Math.max(naturalW, naturalH)
        : 1;

    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));
    const { ctx } = createCanvas(width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    return { imageData, width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function rotateImageData90(
  input: ImageData,
  direction: 'cw' | 'ccw'
): ImageData {
  const { width: srcW, height: srcH, data: src } = input;
  const dstW = srcH;
  const dstH = srcW;
  const dst = new Uint8ClampedArray(dstW * dstH * 4);

  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const srcIdx = (y * srcW + x) * 4;
      const dstX = direction === 'cw' ? srcH - 1 - y : y;
      const dstY = direction === 'cw' ? x : srcW - 1 - x;
      const dstIdx = (dstY * dstW + dstX) * 4;

      dst[dstIdx] = src[srcIdx];
      dst[dstIdx + 1] = src[srcIdx + 1];
      dst[dstIdx + 2] = src[srcIdx + 2];
      dst[dstIdx + 3] = src[srcIdx + 3];
    }
  }

  return makeImageData(dst, dstW, dstH);
}

export function cropImageData(input: ImageData, rect: BoundingBox): ImageData {
  const startX = Math.max(0, Math.min(input.width - 1, Math.round(rect.x)));
  const startY = Math.max(0, Math.min(input.height - 1, Math.round(rect.y)));
  const cropW = Math.max(
    1,
    Math.min(input.width - startX, Math.round(rect.width))
  );
  const cropH = Math.max(
    1,
    Math.min(input.height - startY, Math.round(rect.height))
  );

  const dst = new Uint8ClampedArray(cropW * cropH * 4);
  const src = input.data;

  for (let y = 0; y < cropH; y++) {
    const srcRowStart = ((startY + y) * input.width + startX) * 4;
    const dstRowStart = y * cropW * 4;
    dst.set(src.subarray(srcRowStart, srcRowStart + cropW * 4), dstRowStart);
  }

  return makeImageData(dst, cropW, cropH);
}

export function imageDataToDataUrl(imageData: ImageData): string {
  const { canvas, ctx } = createCanvas(imageData.width, imageData.height);
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

export async function imageDataToBlob(
  imageData: ImageData,
  mimeType = 'image/png',
  quality = 0.92
): Promise<Blob> {
  const { canvas, ctx } = createCanvas(imageData.width, imageData.height);
  ctx.putImageData(imageData, 0, 0);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to encode ImageData to Blob'));
        }
      },
      mimeType,
      quality
    );
  });
}

export function createThumbnailDataUrl(
  imageData: ImageData,
  maxWidth = 160
): string {
  const scale = imageData.width > maxWidth ? maxWidth / imageData.width : 1;
  const thumbW = Math.max(1, Math.round(imageData.width * scale));
  const thumbH = Math.max(1, Math.round(imageData.height * scale));

  const { canvas: srcCanvas, ctx: srcCtx } = createCanvas(
    imageData.width,
    imageData.height
  );
  srcCtx.putImageData(imageData, 0, 0);

  const { canvas: dstCanvas, ctx: dstCtx } = createCanvas(thumbW, thumbH);
  dstCtx.drawImage(srcCanvas, 0, 0, thumbW, thumbH);
  return dstCanvas.toDataURL('image/jpeg', 0.8);
}
