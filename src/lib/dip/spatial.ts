import { clampByte } from './pixel-buffer';

const GAUSSIAN_1D = [1, 4, 6, 4, 1];

export function applyGaussianBlur(
  gray: Uint8Array,
  width: number,
  height: number
): Uint8Array {
  if (width <= 0 || height <= 0 || gray.length === 0) {
    return new Uint8Array(0);
  }

  const temp = new Float64Array(width * height);
  // Horizontal 1D pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -2; k <= 2; k++) {
        const sx = Math.max(0, Math.min(width - 1, x + k));
        acc += gray[row + sx] * GAUSSIAN_1D[k + 2];
      }
      temp[row + x] = acc / 16;
    }
  }

  // Vertical 1D pass
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -2; k <= 2; k++) {
        const sy = Math.max(0, Math.min(height - 1, y + k));
        acc += temp[sy * width + x] * GAUSSIAN_1D[k + 2];
      }
      out[row + x] = clampByte(acc / 16);
    }
  }

  return out;
}

export function applyMedianFilter3x3(
  gray: Uint8Array,
  width: number,
  height: number
): Uint8Array {
  if (width <= 0 || height <= 0 || gray.length === 0) {
    return new Uint8Array(0);
  }

  const out = new Uint8Array(width * height);
  const win = new Uint8Array(9);

  for (let y = 0; y < height; y++) {
    const ym1 = Math.max(0, y - 1);
    const yp1 = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xm1 = Math.max(0, x - 1);
      const xp1 = Math.min(width - 1, x + 1);

      win[0] = gray[ym1 * width + xm1];
      win[1] = gray[ym1 * width + x];
      win[2] = gray[ym1 * width + xp1];
      win[3] = gray[y * width + xm1];
      win[4] = gray[y * width + x];
      win[5] = gray[y * width + xp1];
      win[6] = gray[yp1 * width + xm1];
      win[7] = gray[yp1 * width + x];
      win[8] = gray[yp1 * width + xp1];

      // Insertion sort 9 elements in place
      for (let i = 1; i < 9; i++) {
        const key = win[i];
        let j = i - 1;
        while (j >= 0 && win[j] > key) {
          win[j + 1] = win[j];
          j--;
        }
        win[j + 1] = key;
      }

      out[y * width + x] = win[4];
    }
  }

  return out;
}

export function applyUnsharpMask(
  gray: Uint8Array,
  width: number,
  height: number,
  amount = 1.0
): Uint8Array {
  if (width <= 0 || height <= 0 || gray.length === 0) {
    return new Uint8Array(0);
  }

  const safeAmount = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  const blurred = applyGaussianBlur(gray, width, height);
  const out = new Uint8Array(gray.length);

  for (let i = 0; i < gray.length; i++) {
    const detail = gray[i] - blurred[i];
    out[i] = clampByte(gray[i] + safeAmount * detail);
  }

  return out;
}
