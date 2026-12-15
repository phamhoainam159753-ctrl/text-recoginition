import type { BoundingBox } from '@/types/dip';
import { clampByte, cloneImageData, createImageData, rgbaToGray } from './pixel-buffer';
import { computeHistogram } from './point';
import { applyGaussianBlur } from './spatial';

export function computeOtsuThreshold(gray: Uint8Array): number {
  const total = gray.length;
  if (total === 0) return 128;

  const hist = computeHistogram(gray);
  let sumTotal = 0;
  for (let t = 0; t < 256; t++) {
    sumTotal += t * hist[t];
  }

  let wB = 0;
  let sumB = 0;
  let maxVar = -1;
  let bestStart = 128;
  let bestEnd = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumTotal - sumB) / wF;
    const varBetween = wB * wF * (mB - mF) * (mB - mF);

    if (varBetween > maxVar + 1e-9) {
      maxVar = varBetween;
      bestStart = t;
      bestEnd = t;
    } else if (Math.abs(varBetween - maxVar) <= 1e-9) {
      bestEnd = t;
    }
  }

  if (maxVar <= 0) {
    return clampByte(sumTotal / total);
  }
  return Math.round((bestStart + bestEnd) / 2);
}

export function applyOtsuThreshold(gray: Uint8Array): Uint8Array {
  const threshold = computeOtsuThreshold(gray);
  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    out[i] = gray[i] > threshold ? 255 : 0;
  }
  return out;
}

export function applyAdaptiveThreshold(
  gray: Uint8Array,
  width: number,
  height: number,
  windowSize = 15,
  c = 10
): Uint8Array {
  if (width <= 0 || height <= 0 || gray.length === 0) {
    return new Uint8Array(0);
  }

  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const srcRow = y * width;
    const dstRow = (y + 1) * stride;
    const prevRow = y * stride;
    for (let x = 0; x < width; x++) {
      rowSum += gray[srcRow + x];
      integral[dstRow + x + 1] = integral[prevRow + x + 1] + rowSum;
    }
  }

  const half = Math.max(1, Math.floor(windowSize / 2));
  const out = new Uint8Array(width * height);

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(height - 1, y + half);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(width - 1, x + half);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * stride + (x1 + 1)] -
        integral[y0 * stride + (x1 + 1)] -
        integral[(y1 + 1) * stride + x0] +
        integral[y0 * stride + x0];
      const mean = sum / count;
      out[row + x] = gray[row + x] > mean - c ? 255 : 0;
    }
  }

  return out;
}

export function detectCannyEdges(
  gray: Uint8Array,
  width: number,
  height: number,
  lowThreshold = 50,
  highThreshold = 150
): Uint8Array {
  if (width < 3 || height < 3 || gray.length === 0) {
    return new Uint8Array(gray.length);
  }

  const smoothed = applyGaussianBlur(gray, width, height);
  const mag = new Float64Array(width * height);
  const dir = new Uint8Array(width * height);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const gx =
        -smoothed[(y - 1) * width + (x - 1)] +
        smoothed[(y - 1) * width + (x + 1)] -
        2 * smoothed[y * width + (x - 1)] +
        2 * smoothed[y * width + (x + 1)] -
        smoothed[(y + 1) * width + (x - 1)] +
        smoothed[(y + 1) * width + (x + 1)];
      const gy =
        -smoothed[(y - 1) * width + (x - 1)] -
        2 * smoothed[(y - 1) * width + x] -
        smoothed[(y - 1) * width + (x + 1)] +
        smoothed[(y + 1) * width + (x - 1)] +
        2 * smoothed[(y + 1) * width + x] +
        smoothed[(y + 1) * width + (x + 1)];

      mag[idx] = Math.hypot(gx, gy);
      let angle = (Math.atan2(gy, gx) * 180) / Math.PI;
      if (angle < 0) angle += 180;

      if (angle < 22.5 || angle >= 157.5) dir[idx] = 0;
      else if (angle < 67.5) dir[idx] = 45;
      else if (angle < 112.5) dir[idx] = 90;
      else dir[idx] = 135;
    }
  }

  // Non-maximum suppression & double threshold
  const nms = new Uint8Array(width * height);
  const strong: number[] = [];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const m = mag[idx];
      if (m < lowThreshold) continue;

      let m1 = 0;
      let m2 = 0;
      if (dir[idx] === 0) {
        m1 = mag[idx - 1];
        m2 = mag[idx + 1];
      } else if (dir[idx] === 45) {
        m1 = mag[(y - 1) * width + (x + 1)];
        m2 = mag[(y + 1) * width + (x - 1)];
      } else if (dir[idx] === 90) {
        m1 = mag[(y - 1) * width + x];
        m2 = mag[(y + 1) * width + x];
      } else {
        m1 = mag[(y - 1) * width + (x - 1)];
        m2 = mag[(y + 1) * width + (x + 1)];
      }

      if (m >= m1 && m >= m2) {
        if (m >= highThreshold) {
          nms[idx] = 255;
          strong.push(idx);
        } else {
          nms[idx] = 128;
        }
      }
    }
  }

  // Hysteresis edge tracking
  let head = 0;
  while (head < strong.length) {
    const idx = strong[head++];
    const x = idx % width;
    const y = Math.floor(idx / width);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const nIdx = ny * width + nx;
          if (nms[nIdx] === 128) {
            nms[nIdx] = 255;
            strong.push(nIdx);
          }
        }
      }
    }
  }

  for (let i = 0; i < nms.length; i++) {
    if (nms[i] !== 255) nms[i] = 0;
  }
  return nms;
}

export function estimateDeskewAngle(
  gray: Uint8Array,
  width: number,
  height: number
): number {
  if (width < 8 || height < 8 || gray.length === 0) return 0;

  const step = Math.max(1, Math.floor(Math.max(width, height) / 200));
  const dw = Math.max(1, Math.floor(width / step));
  const dh = Math.max(1, Math.floor(height / step));
  const down = new Uint8Array(dw * dh);

  for (let y = 0; y < dh; y++) {
    const sy = y * step;
    for (let x = 0; x < dw; x++) {
      down[y * dw + x] = gray[sy * width + x * step];
    }
  }

  const thresh = computeOtsuThreshold(down);
  const fgX: number[] = [];
  const fgY: number[] = [];
  const cx = dw / 2;
  const cy = dh / 2;

  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      if (down[y * dw + x] <= thresh) {
        fgX.push(x - cx);
        fgY.push(y - cy);
      }
    }
  }

  if (fgX.length === 0 || fgX.length === dw * dh) return 0;

  const maxDiag = Math.ceil(Math.hypot(dw, dh)) + 2;
  const rowCounts = new Int32Array(maxDiag);
  const halfDiag = Math.floor(maxDiag / 2);

  let bestAngle = 0;
  let bestVar = -1;
  let zeroVar = 0;

  for (let deg = -10; deg <= 10.001; deg += 0.5) {
    rowCounts.fill(0);
    const rad = (deg * Math.PI) / 180;
    const sinA = Math.sin(rad);
    const cosA = Math.cos(rad);

    for (let i = 0; i < fgX.length; i++) {
      const ny = Math.round(fgX[i] * sinA + fgY[i] * cosA + halfDiag);
      if (ny >= 0 && ny < maxDiag) {
        rowCounts[ny]++;
      }
    }

    const mean = fgX.length / maxDiag;
    let variance = 0;
    for (let r = 0; r < maxDiag; r++) {
      const diff = rowCounts[r] - mean;
      variance += diff * diff;
    }

    if (Math.abs(deg) < 1e-6) {
      zeroVar = variance;
    }
    if (variance > bestVar) {
      bestVar = variance;
      bestAngle = Number(deg.toFixed(1));
    }
  }

  if (bestVar <= zeroVar * 1.01) {
    return 0;
  }
  return bestAngle;
}

export function rotateImageDataByAngle(
  imageData: ImageData,
  angleDeg: number
): ImageData {
  if (!Number.isFinite(angleDeg) || Math.abs(angleDeg) < 0.01) {
    return cloneImageData(imageData);
  }

  const { data, width, height } = imageData;
  const out = new Uint8ClampedArray(data.length);
  const rad = (-angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const sx = dx * cosA - dy * sinA + cx;
      const sy = dx * sinA + dy * cosA + cy;
      const dstIdx = (y * width + x) * 4;

      if (sx < 0 || sx >= width - 1 || sy < 0 || sy >= height - 1) {
        out[dstIdx] = 255;
        out[dstIdx + 1] = 255;
        out[dstIdx + 2] = 255;
        out[dstIdx + 3] = 255;
        continue;
      }

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;

      const i00 = (y0 * width + x0) * 4;
      const i10 = (y0 * width + x0 + 1) * 4;
      const i01 = ((y0 + 1) * width + x0) * 4;
      const i11 = ((y0 + 1) * width + x0 + 1) * 4;

      for (let c = 0; c < 4; c++) {
        const top = data[i00 + c] * (1 - fx) + data[i10 + c] * fx;
        const bot = data[i01 + c] * (1 - fx) + data[i11 + c] * fx;
        out[dstIdx + c] = clampByte(top * (1 - fy) + bot * fy);
      }
    }
  }

  return createImageData(out, width, height);
}

export function detectTextLineBoxes(
  gray: Uint8Array,
  width: number,
  height: number
): BoundingBox[] {
  if (width <= 0 || height <= 0 || gray.length === 0) {
    return [];
  }

  const thresh = computeOtsuThreshold(gray);
  // Check uniform image
  let minVal = 255;
  let maxVal = 0;
  for (let i = 0; i < gray.length; i++) {
    if (gray[i] < minVal) minVal = gray[i];
    if (gray[i] > maxVal) maxVal = gray[i];
  }
  if (maxVal - minVal < 5) {
    return [];
  }

  // Invert dark text to foreground (1)
  const fg = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) {
    fg[i] = gray[i] <= thresh ? 1 : 0;
  }

  // Separable horizontal dilation (~15x3) to merge characters/words into text lines
  const hRadius = 7;
  const vRadius = 1;
  const hDilated = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - hRadius);
      const x1 = Math.min(width - 1, x + hRadius);
      let found = 0;
      for (let kx = x0; kx <= x1; kx++) {
        if (fg[row + kx] === 1) {
          found = 1;
          break;
        }
      }
      hDilated[row + x] = found;
    }
  }

  const dilated = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - vRadius);
    const y1 = Math.min(height - 1, y + vRadius);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let found = 0;
      for (let ky = y0; ky <= y1; ky++) {
        if (hDilated[ky * width + x] === 1) {
          found = 1;
          break;
        }
      }
      dilated[row + x] = found;
    }
  }

  // 8-connected components
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const boxes: BoundingBox[] = [];

  for (let start = 0; start < width * height; start++) {
    if (dilated[start] !== 1 || visited[start] === 1) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visited[start] = 1;

    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let area = 0;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = Math.floor(idx / width);
      area++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const nIdx = ny * width + nx;
          if (dilated[nIdx] === 1 && visited[nIdx] === 0) {
            visited[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }
    }

    const boxWidth = maxX - minX + 1;
    const boxHeight = maxY - minY + 1;
    if (boxWidth >= 8 && boxHeight >= 3 && area >= 20) {
      boxes.push({
        x: minX,
        y: minY,
        width: boxWidth,
        height: boxHeight,
      });
    }
  }

  boxes.sort((a, b) => a.y - b.y || a.x - b.x);
  return boxes;
}

// Re-export rgbaToGray convenience for callers if needed (unused internally)
export { rgbaToGray };
