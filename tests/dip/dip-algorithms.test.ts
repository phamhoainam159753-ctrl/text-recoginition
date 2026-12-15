import { describe, it, expect } from 'vitest';
import {
  createImageData,
  cloneImageData,
  rgbaToGray,
  grayToRgba,
  clampByte,
} from '@/lib/dip/pixel-buffer';
import { applyGrayWorldWhiteBalance } from '@/lib/dip/color';
import { computeHistogram, applyGammaLut, applyClahe } from '@/lib/dip/point';
import {
  applyGaussianBlur,
  applyMedianFilter3x3,
  applyUnsharpMask,
} from '@/lib/dip/spatial';
import {
  erodeGray,
  dilateGray,
  openGray,
  closeGray,
  removeUnevenIllumination,
} from '@/lib/dip/morphology';
import {
  computeOtsuThreshold,
  applyOtsuThreshold,
  applyAdaptiveThreshold,
  detectCannyEdges,
  estimateDeskewAngle,
  rotateImageDataByAngle,
  detectTextLineBoxes,
} from '@/lib/dip/segmentation';

function makeSolidImageData(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  a = 255
): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = a;
  }
  return createImageData(data, width, height);
}

describe('Ch.1 & Ch.5: pixel-buffer & color', () => {
  it('clampByte clamps and handles NaN/Infinity safely', () => {
    expect(clampByte(-10)).toBe(0);
    expect(clampByte(300)).toBe(255);
    expect(clampByte(127.6)).toBe(128);
    expect(clampByte(Number.NaN)).toBe(0);
    expect(clampByte(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('rgbaToGray converts (255,0,0) to ~76 and (0,255,0) to ~150', () => {
    const red = makeSolidImageData(2, 2, 255, 0, 0);
    const green = makeSolidImageData(2, 2, 0, 255, 0);
    const redGray = rgbaToGray(red);
    const greenGray = rgbaToGray(green);

    expect(redGray[0]).toBeGreaterThanOrEqual(75);
    expect(redGray[0]).toBeLessThanOrEqual(77);
    expect(greenGray[0]).toBeGreaterThanOrEqual(149);
    expect(greenGray[0]).toBeLessThanOrEqual(151);
  });

  it('grayToRgba and cloneImageData preserve dimensions and do not mutate input', () => {
    const gray = new Uint8Array([10, 20, 30, 40]);
    const img = grayToRgba(gray, 2, 2);
    expect(img.width).toBe(2);
    expect(img.height).toBe(2);
    expect(img.data[0]).toBe(10);
    expect(img.data[3]).toBe(255);

    const cloned = cloneImageData(img);
    cloned.data[0] = 255;
    expect(img.data[0]).toBe(10);
  });

  it('applyGrayWorldWhiteBalance balances yellow-tinted image and produces no NaN on all-black', () => {
    const yellow = makeSolidImageData(4, 4, 200, 180, 90);
    const balanced = applyGrayWorldWhiteBalance(yellow);
    // All pixels should have closer R, G, B channels
    const r = balanced.data[0];
    const g = balanced.data[1];
    const b = balanced.data[2];
    expect(Math.abs(r - g)).toBeLessThanOrEqual(2);
    expect(Math.abs(g - b)).toBeLessThanOrEqual(2);
    // Input must not be mutated
    expect(yellow.data[2]).toBe(90);

    const black = makeSolidImageData(4, 4, 0, 0, 0);
    const blackOut = applyGrayWorldWhiteBalance(black);
    for (let i = 0; i < blackOut.data.length; i++) {
      expect(Number.isNaN(blackOut.data[i])).toBe(false);
    }
    expect(blackOut.data[0]).toBe(0);
    expect(blackOut.data[3]).toBe(255);
  });
});

describe('Ch.2: point operations', () => {
  it('computeHistogram sums to width * height', () => {
    const width = 10;
    const height = 8;
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i++) {
      gray[i] = (i * 7) % 256;
    }
    const hist = computeHistogram(gray);
    expect(hist).toHaveLength(256);
    const sum = hist.reduce((acc, v) => acc + v, 0);
    expect(sum).toBe(width * height);
  });

  it('applyGammaLut with gamma=1.0 is identity and gamma<1 brightens midtones', () => {
    const gray = new Uint8Array([0, 64, 128, 192, 255]);
    const id = applyGammaLut(gray, 1.0);
    expect(Array.from(id)).toEqual([0, 64, 128, 192, 255]);

    const bright = applyGammaLut(gray, 0.5);
    expect(bright[0]).toBe(0);
    expect(bright[2]).toBeGreaterThan(128);
    expect(bright[4]).toBe(255);
  });

  it('applyClahe preserves [0,255] and handles uniform flat image cleanly', () => {
    const flat = new Uint8Array(16 * 16).fill(128);
    const flatOut = applyClahe(flat, 16, 16, 2.0);
    expect(flatOut).toHaveLength(256);
    for (let i = 0; i < flatOut.length; i++) {
      expect(Number.isNaN(flatOut[i])).toBe(false);
      expect(flatOut[i]).toBeGreaterThanOrEqual(0);
      expect(flatOut[i]).toBeLessThanOrEqual(255);
    }

    const grad = new Uint8Array(32 * 32);
    for (let i = 0; i < grad.length; i++) {
      grad[i] = (i * 3) % 256;
    }
    const gradOut = applyClahe(grad, 32, 32, 2.0);
    for (let i = 0; i < gradOut.length; i++) {
      expect(gradOut[i]).toBeGreaterThanOrEqual(0);
      expect(gradOut[i]).toBeLessThanOrEqual(255);
    }
  });
});

describe('Ch.3: spatial filtering', () => {
  it('applyMedianFilter3x3 removes single 255 salt noise surrounded by 0s', () => {
    const width = 5;
    const height = 5;
    const gray = new Uint8Array(width * height).fill(0);
    gray[2 * width + 2] = 255;

    const filtered = applyMedianFilter3x3(gray, width, height);
    expect(filtered[2 * width + 2]).toBe(0);
    expect(gray[2 * width + 2]).toBe(255);
  });

  it('applyGaussianBlur smooths a sharp impulse', () => {
    const width = 7;
    const height = 7;
    const gray = new Uint8Array(width * height).fill(0);
    gray[3 * width + 3] = 255;

    const blurred = applyGaussianBlur(gray, width, height);
    expect(blurred[3 * width + 3]).toBeLessThan(255);
    expect(blurred[3 * width + 3]).toBeGreaterThan(0);
    expect(blurred[3 * width + 4]).toBeGreaterThan(0);
  });

  it('applyUnsharpMask increases edge contrast on a step edge', () => {
    const width = 10;
    const height = 5;
    const gray = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        gray[y * width + x] = x < 5 ? 60 : 180;
      }
    }

    const sharpened = applyUnsharpMask(gray, width, height, 1.5);
    // Left side of edge (x=4) should be <= 60, right side (x=5) should be >= 180
    const leftVal = sharpened[2 * width + 4];
    const rightVal = sharpened[2 * width + 5];
    expect(leftVal).toBeLessThan(60);
    expect(rightVal).toBeGreaterThan(180);
  });
});

describe('Ch.6: morphology', () => {
  it('erodeGray shrinks white 3x3 square to 1x1', () => {
    const width = 7;
    const height = 7;
    const gray = new Uint8Array(width * height).fill(0);
    for (let y = 2; y <= 4; y++) {
      for (let x = 2; x <= 4; x++) {
        gray[y * width + x] = 255;
      }
    }

    const eroded = erodeGray(gray, width, height, 3);
    let whiteCount = 0;
    for (let i = 0; i < eroded.length; i++) {
      if (eroded[i] === 255) whiteCount++;
    }
    expect(whiteCount).toBe(1);
    expect(eroded[3 * width + 3]).toBe(255);
  });

  it('dilateGray expands single white pixel to 3x3', () => {
    const width = 7;
    const height = 7;
    const gray = new Uint8Array(width * height).fill(0);
    gray[3 * width + 3] = 255;

    const dilated = dilateGray(gray, width, height, 3);
    let whiteCount = 0;
    for (let i = 0; i < dilated.length; i++) {
      if (dilated[i] === 255) whiteCount++;
    }
    expect(whiteCount).toBe(9);
  });

  it('openGray and closeGray preserve valid byte range', () => {
    const gray = new Uint8Array(5 * 5).fill(100);
    gray[12] = 255;
    const opened = openGray(gray, 5, 5, 3);
    const closed = closeGray(gray, 5, 5, 3);
    expect(opened[12]).toBe(100);
    expect(closed[12]).toBe(255);
  });

  it('removeUnevenIllumination flattens linear brightness gradient while preserving dark text strokes', () => {
    const width = 80;
    const height = 40;
    const gray = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const bg = Math.round(100 + (x / (width - 1)) * 140);
        gray[y * width + x] = bg;
      }
    }
    // Draw a dark 3px-tall stroke across the middle
    for (let y = 18; y <= 20; y++) {
      for (let x = 20; x <= 60; x++) {
        gray[y * width + x] = 20;
      }
    }

    const normalized = removeUnevenIllumination(gray, width, height, 31);
    // Background at left (x=20, y=5) and right (x=60, y=5) should both be near 255
    const leftBg = normalized[5 * width + 20];
    const rightBg = normalized[5 * width + 60];
    expect(Math.abs(leftBg - rightBg)).toBeLessThan(20);
    expect(leftBg).toBeGreaterThan(220);
    expect(rightBg).toBeGreaterThan(220);
    // Dark stroke should remain dark
    const strokeVal = normalized[19 * width + 40];
    expect(strokeVal).toBeLessThan(80);
  });
});

describe('Ch.7 & Ch.6.12: segmentation & text-line detection', () => {
  it('computeOtsuThreshold on bimodal image (50% 30, 50% 220) returns strictly between 30 and 220 and handles uniform image without NaN', () => {
    const bimodal = new Uint8Array(100);
    for (let i = 0; i < 50; i++) bimodal[i] = 30;
    for (let i = 50; i < 100; i++) bimodal[i] = 220;

    const thresh = computeOtsuThreshold(bimodal);
    expect(thresh).toBeGreaterThan(30);
    expect(thresh).toBeLessThan(220);

    const bin = applyOtsuThreshold(bimodal);
    expect(bin[0]).toBe(0);
    expect(bin[99]).toBe(255);

    const uniform = new Uint8Array(64).fill(128);
    const uniformThresh = computeOtsuThreshold(uniform);
    expect(Number.isNaN(uniformThresh)).toBe(false);
  });

  it('applyAdaptiveThreshold outputs only 0 or 255', () => {
    const width = 20;
    const height = 20;
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i++) {
      gray[i] = (i * 13) % 256;
    }
    const out = applyAdaptiveThreshold(gray, width, height, 7, 5);
    for (let i = 0; i < out.length; i++) {
      expect(out[i] === 0 || out[i] === 255).toBe(true);
    }
  });

  it('detectCannyEdges detects edges on a step block', () => {
    const width = 16;
    const height = 16;
    const gray = new Uint8Array(width * height).fill(0);
    for (let y = 4; y < 12; y++) {
      for (let x = 4; x < 12; x++) {
        gray[y * width + x] = 255;
      }
    }
    const edges = detectCannyEdges(gray, width, height);
    let edgeCount = 0;
    for (let i = 0; i < edges.length; i++) {
      if (edges[i] === 255) edgeCount++;
    }
    expect(edgeCount).toBeGreaterThan(0);
  });

  it('estimateDeskewAngle and rotateImageDataByAngle run cleanly', () => {
    const width = 60;
    const height = 40;
    const img = makeSolidImageData(width, height, 255, 255, 255);
    // Horizontal dark bar
    for (let y = 18; y <= 21; y++) {
      for (let x = 10; x <= 50; x++) {
        const idx = (y * width + x) * 4;
        img.data[idx] = 0;
        img.data[idx + 1] = 0;
        img.data[idx + 2] = 0;
      }
    }
    const angle = estimateDeskewAngle(rgbaToGray(img), width, height);
    expect(Number.isNaN(angle)).toBe(false);
    expect(Math.abs(angle)).toBeLessThanOrEqual(10);

    const rotated = rotateImageDataByAngle(img, 2.0);
    expect(rotated.width).toBe(width);
    expect(rotated.height).toBe(height);
  });

  it('detectTextLineBoxes finds 2 distinct horizontal bounding boxes on synthetic 2-line dark-on-light canvas', () => {
    const width = 120;
    const height = 80;
    const gray = new Uint8Array(width * height).fill(245);

    // Line 1: y in [14..22], simulated word segments
    for (let y = 14; y <= 22; y++) {
      for (let x = 15; x <= 45; x++) gray[y * width + x] = 20;
      for (let x = 52; x <= 90; x++) gray[y * width + x] = 20;
    }

    // Line 2: y in [48..56], simulated word segments
    for (let y = 48; y <= 56; y++) {
      for (let x = 20; x <= 55; x++) gray[y * width + x] = 20;
      for (let x = 62; x <= 100; x++) gray[y * width + x] = 20;
    }

    const boxes = detectTextLineBoxes(gray, width, height);
    expect(boxes).toHaveLength(2);
    expect(boxes[0].y).toBeLessThan(boxes[1].y);
    expect(boxes[0].width).toBeGreaterThan(50);
    expect(boxes[1].width).toBeGreaterThan(50);
  });
});
