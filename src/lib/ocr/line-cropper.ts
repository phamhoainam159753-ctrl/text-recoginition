import { rgbaToGray } from '@/lib/dip/pixel-buffer';
import { detectTextLineBoxes } from '@/lib/dip/segmentation';
import type { BoundingBox } from '@/types/dip';

export interface CroppedTextLine {
  canvas: HTMLCanvasElement;
  box: BoundingBox;
}

/**
 * Splits an ImageData into ordered horizontal text-line canvases using
 * the DIP Chapter 6.12 / 7 line detector. Falls back to the full image
 * when no distinct line boxes are detected.
 */
export function cropTextLinesFromImageData(
  imageData: ImageData,
  paddingPx = 4
): CroppedTextLine[] {
  const { width, height } = imageData;
  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = width;
  sourceCanvas.height = height;
  const sourceCtx = sourceCanvas.getContext('2d');
  if (!sourceCtx) {
    return [];
  }
  sourceCtx.putImageData(imageData, 0, 0);

  const gray = rgbaToGray(imageData);
  const rawBoxes = detectTextLineBoxes(gray, width, height);

  const boxes: BoundingBox[] =
    rawBoxes.length > 0
      ? [...rawBoxes].sort((a, b) => a.y - b.y || a.x - b.x)
      : [{ x: 0, y: 0, width, height }];

  const lines: CroppedTextLine[] = [];
  for (const box of boxes) {
    const sx = Math.max(0, box.x - paddingPx);
    const sy = Math.max(0, box.y - paddingPx);
    const ex = Math.min(width, box.x + box.width + paddingPx);
    const ey = Math.min(height, box.y + box.height + paddingPx);
    const sw = Math.max(1, ex - sx);
    const sh = Math.max(1, ey - sy);

    const lineCanvas = document.createElement('canvas');
    lineCanvas.width = sw;
    lineCanvas.height = sh;
    const lineCtx = lineCanvas.getContext('2d');
    if (!lineCtx) {
      continue;
    }
    lineCtx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    lines.push({ canvas: lineCanvas, box: { x: sx, y: sy, width: sw, height: sh } });
  }

  return lines;
}
