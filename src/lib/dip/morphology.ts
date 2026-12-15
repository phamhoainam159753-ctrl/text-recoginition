import { clampByte } from './pixel-buffer';

function separableExtremum(
  gray: Uint8Array,
  width: number,
  height: number,
  kernelSize: number,
  mode: 'min' | 'max'
): Uint8Array {
  if (width <= 0 || height <= 0 || gray.length === 0) {
    return new Uint8Array(0);
  }

  const size = Math.max(1, Math.floor(kernelSize));
  const half = Math.floor(size / 2);
  const temp = new Uint8Array(width * height);
  const isMin = mode === 'min';

  // Horizontal 1D pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let best = isMin ? 255 : 0;
      const xStart = Math.max(0, x - half);
      const xEnd = Math.min(width - 1, x + half);
      for (let kx = xStart; kx <= xEnd; kx++) {
        const val = gray[row + kx];
        if (isMin ? val < best : val > best) {
          best = val;
        }
      }
      temp[row + x] = best;
    }
  }

  // Vertical 1D pass
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const yStart = Math.max(0, y - half);
    const yEnd = Math.min(height - 1, y + half);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let best = isMin ? 255 : 0;
      for (let ky = yStart; ky <= yEnd; ky++) {
        const val = temp[ky * width + x];
        if (isMin ? val < best : val > best) {
          best = val;
        }
      }
      out[row + x] = best;
    }
  }

  return out;
}

export function erodeGray(
  gray: Uint8Array,
  width: number,
  height: number,
  kernelSize = 3
): Uint8Array {
  return separableExtremum(gray, width, height, kernelSize, 'min');
}

export function dilateGray(
  gray: Uint8Array,
  width: number,
  height: number,
  kernelSize = 3
): Uint8Array {
  return separableExtremum(gray, width, height, kernelSize, 'max');
}

export function openGray(
  gray: Uint8Array,
  width: number,
  height: number,
  kernelSize = 3
): Uint8Array {
  return dilateGray(
    erodeGray(gray, width, height, kernelSize),
    width,
    height,
    kernelSize
  );
}

export function closeGray(
  gray: Uint8Array,
  width: number,
  height: number,
  kernelSize = 3
): Uint8Array {
  return erodeGray(
    dilateGray(gray, width, height, kernelSize),
    width,
    height,
    kernelSize
  );
}

export function removeUnevenIllumination(
  gray: Uint8Array,
  width: number,
  height: number,
  kernelSize = 31
): Uint8Array {
  if (width <= 0 || height <= 0 || gray.length === 0) {
    return new Uint8Array(0);
  }

  let sum = 0;
  for (let i = 0; i < gray.length; i++) {
    sum += gray[i];
  }
  const mean = sum / gray.length;

  const out = new Uint8Array(gray.length);
  if (mean < 100) {
    // Dark-background image (e.g. dark UI or chalkboard): estimate dark floor via opening
    const bg = openGray(gray, width, height, kernelSize);
    for (let i = 0; i < gray.length; i++) {
      out[i] = clampByte(gray[i] - bg[i] + mean);
    }
    return out;
  }

  const bg = closeGray(gray, width, height, kernelSize);
  for (let i = 0; i < gray.length; i++) {
    const denom = Math.max(bg[i], 1);
    out[i] = clampByte((gray[i] / denom) * 255);
  }
  return out;
}
