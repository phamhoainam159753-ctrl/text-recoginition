import { clampByte } from './pixel-buffer';

export function computeHistogram(gray: Uint8Array): number[] {
  const hist = new Array<number>(256).fill(0);
  for (let i = 0; i < gray.length; i++) {
    hist[gray[i]]++;
  }
  return hist;
}

export function applyGammaLut(gray: Uint8Array, gamma: number): Uint8Array {
  const safeGamma = Number.isFinite(gamma) && gamma > 0 ? gamma : 1.0;
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    lut[i] = clampByte(255 * Math.pow(i / 255, safeGamma));
  }

  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    out[i] = lut[gray[i]];
  }
  return out;
}

export function applyClahe(
  gray: Uint8Array,
  width: number,
  height: number,
  clipLimit = 2.0,
  gridSize = 8
): Uint8Array {
  if (width <= 0 || height <= 0 || gray.length === 0) {
    return new Uint8Array(0);
  }

  const safeGrid = Math.max(1, Math.floor(gridSize));
  const tilesX = Math.max(1, Math.min(safeGrid, width));
  const tilesY = Math.max(1, Math.min(safeGrid, height));
  const safeClip = Number.isFinite(clipLimit) && clipLimit > 0 ? clipLimit : 2.0;

  const luts: Uint8Array[] = new Array(tilesX * tilesY);
  const tileCentersX = new Float64Array(tilesX);
  const tileCentersY = new Float64Array(tilesY);

  for (let ty = 0; ty < tilesY; ty++) {
    const y0 = Math.floor((ty * height) / tilesY);
    const y1 = Math.floor(((ty + 1) * height) / tilesY);
    tileCentersY[ty] = (y0 + y1 - 1) / 2;

    for (let tx = 0; tx < tilesX; tx++) {
      const x0 = Math.floor((tx * width) / tilesX);
      const x1 = Math.floor(((tx + 1) * width) / tilesX);
      if (ty === 0) {
        tileCentersX[tx] = (x0 + x1 - 1) / 2;
      }

      const hist = new Int32Array(256);
      let tilePixels = 0;
      for (let y = y0; y < y1; y++) {
        const rowOffset = y * width;
        for (let x = x0; x < x1; x++) {
          hist[gray[rowOffset + x]]++;
          tilePixels++;
        }
      }

      const lut = new Uint8Array(256);
      if (tilePixels === 0) {
        for (let i = 0; i < 256; i++) lut[i] = i;
        luts[ty * tilesX + tx] = lut;
        continue;
      }

      // Clip & redistribute excess
      const limit = Math.max(1, Math.round((safeClip * tilePixels) / 256));
      let excess = 0;
      for (let i = 0; i < 256; i++) {
        if (hist[i] > limit) {
          excess += hist[i] - limit;
          hist[i] = limit;
        }
      }

      const avgInc = Math.floor(excess / 256);
      let rem = excess - avgInc * 256;
      if (avgInc > 0 || rem > 0) {
        for (let i = 0; i < 256; i++) {
          hist[i] += avgInc;
          if (rem > 0) {
            hist[i]++;
            rem--;
          }
        }
      }

      // Build CDF
      let cdf = 0;
      let cdfMin = -1;
      const cdfArr = new Int32Array(256);
      for (let i = 0; i < 256; i++) {
        cdf += hist[i];
        cdfArr[i] = cdf;
        if (cdf > 0 && cdfMin === -1) {
          cdfMin = cdf;
        }
      }

      const denom = tilePixels - cdfMin;
      if (denom <= 0) {
        for (let i = 0; i < 256; i++) lut[i] = i;
      } else {
        for (let i = 0; i < 256; i++) {
          lut[i] = clampByte(((cdfArr[i] - cdfMin) / denom) * 255);
        }
      }

      luts[ty * tilesX + tx] = lut;
    }
  }

  // Bilinear interpolation across tile centers
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    let ty0 = 0;
    while (ty0 + 1 < tilesY && tileCentersY[ty0 + 1] <= y) ty0++;
    const ty1 = Math.min(tilesY - 1, ty0 + 1);
    const dy =
      ty0 === ty1 || y <= tileCentersY[ty0]
        ? 0
        : Math.min(
            1,
            (y - tileCentersY[ty0]) / (tileCentersY[ty1] - tileCentersY[ty0])
          );

    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      let tx0 = 0;
      while (tx0 + 1 < tilesX && tileCentersX[tx0 + 1] <= x) tx0++;
      const tx1 = Math.min(tilesX - 1, tx0 + 1);
      const dx =
        tx0 === tx1 || x <= tileCentersX[tx0]
          ? 0
          : Math.min(
              1,
              (x - tileCentersX[tx0]) / (tileCentersX[tx1] - tileCentersX[tx0])
            );

      const v = gray[rowOffset + x];
      const v00 = luts[ty0 * tilesX + tx0][v];
      const v10 = luts[ty0 * tilesX + tx1][v];
      const v01 = luts[ty1 * tilesX + tx0][v];
      const v11 = luts[ty1 * tilesX + tx1][v];

      const top = v00 * (1 - dx) + v10 * dx;
      const bottom = v01 * (1 - dx) + v11 * dx;
      out[rowOffset + x] = clampByte(top * (1 - dy) + bottom * dy);
    }
  }

  return out;
}
