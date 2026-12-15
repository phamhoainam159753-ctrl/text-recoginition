export function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

export function createImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number
): ImageData {
  if (typeof globalThis.ImageData !== 'undefined') {
    const bufferCopy = new Uint8ClampedArray(data);
    return new globalThis.ImageData(bufferCopy, width, height);
  }
  return {
    data,
    width,
    height,
    colorSpace: 'srgb',
  } as ImageData;
}

export function cloneImageData(imageData: ImageData): ImageData {
  return createImageData(
    new Uint8ClampedArray(imageData.data),
    imageData.width,
    imageData.height
  );
}

export function rgbaToGray(imageData: ImageData): Uint8Array {
  const { data, width, height } = imageData;
  const count = width * height;
  const gray = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    gray[i] = clampByte(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

export function grayToRgba(
  gray: Uint8Array,
  width: number,
  height: number,
  alphaSource?: Uint8ClampedArray
): ImageData {
  const count = width * height;
  const data = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const v = clampByte(gray[i] ?? 0);
    const offset = i * 4;
    data[offset] = v;
    data[offset + 1] = v;
    data[offset + 2] = v;
    data[offset + 3] = alphaSource ? alphaSource[offset + 3] : 255;
  }
  return createImageData(data, width, height);
}
