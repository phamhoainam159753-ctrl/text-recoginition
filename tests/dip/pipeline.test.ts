import { describe, it, expect } from 'vitest';
import { createImageData } from '@/lib/dip/pixel-buffer';
import { DIP_PRESETS, getPresetConfig } from '@/lib/dip/presets';
import { runDipPipeline } from '@/lib/dip/pipeline';
import type { DipPresetId } from '@/types/dip';

function makeSyntheticDocumentImage(width = 64, height = 48): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const isText =
        (y >= 12 && y <= 16 && x >= 10 && x <= 50) ||
        (y >= 28 && y <= 32 && x >= 12 && x <= 48);
      const val = isText ? 25 : 220;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = isText ? val : 200; // slight warm tint
      data[idx + 3] = 255;
    }
  }
  return createImageData(data, width, height);
}

describe('DIP pipeline & presets', () => {
  it('runDipPipeline does not mutate input ImageData and returns valid histograms & durationMs', () => {
    const input = makeSyntheticDocumentImage();
    const snapshot = new Uint8ClampedArray(input.data);
    const config = getPresetConfig('document');

    const result = runDipPipeline(input, config);

    expect(Array.from(input.data)).toEqual(Array.from(snapshot));
    expect(result.processedImageData.width).toBe(input.width);
    expect(result.processedImageData.height).toBe(input.height);
    expect(result.histogramBefore).toHaveLength(256);
    expect(result.histogramAfter).toHaveLength(256);
    expect(result.histogramBefore.reduce((a, b) => a + b, 0)).toBe(
      input.width * input.height
    );
    expect(result.histogramAfter.reduce((a, b) => a + b, 0)).toBe(
      input.width * input.height
    );
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(Number.isNaN(result.deskewAngleDeg)).toBe(false);
  });

  it('executes all 5 presets without error', () => {
    const presetIds: Exclude<DipPresetId, 'custom'>[] = [
      'original',
      'document',
      'remove-shadow',
      'low-light',
      'binarize',
    ];
    const input = makeSyntheticDocumentImage();

    for (const id of presetIds) {
      expect(DIP_PRESETS[id]).toBeDefined();
      const result = runDipPipeline(input, getPresetConfig(id));
      expect(result.processedImageData.data.length).toBe(input.data.length);
      expect(result.durationMs).toBeGreaterThanOrEqual(0);
    }
  });
});
