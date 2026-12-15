import type { DipPipelineConfig, DipPipelineResult } from '@/types/dip';
import {
  cloneImageData,
  grayToRgba,
  rgbaToGray,
} from './pixel-buffer';
import { applyGrayWorldWhiteBalance } from './color';
import { applyClahe, applyGammaLut, computeHistogram } from './point';
import {
  applyGaussianBlur,
  applyMedianFilter3x3,
  applyUnsharpMask,
} from './spatial';
import {
  closeGray,
  openGray,
  removeUnevenIllumination,
} from './morphology';
import {
  applyAdaptiveThreshold,
  applyOtsuThreshold,
  detectTextLineBoxes,
  estimateDeskewAngle,
  rotateImageDataByAngle,
} from './segmentation';

export function runDipPipeline(
  input: ImageData,
  config: DipPipelineConfig
): DipPipelineResult {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { width, height } = input;

  const initialGray = rgbaToGray(input);
  const histogramBefore = computeHistogram(initialGray);

  // 1. Gray World White Balance (Ch.5)
  let workingRgba = config.whiteBalance
    ? applyGrayWorldWhiteBalance(input)
    : cloneImageData(input);

  // 2. Auto Deskew (Ch.7)
  let deskewAngleDeg = 0;
  if (config.autoDeskew) {
    const preDeskewGray = rgbaToGray(workingRgba);
    deskewAngleDeg = estimateDeskewAngle(preDeskewGray, width, height);
    if (Math.abs(deskewAngleDeg) >= 0.01) {
      workingRgba = rotateImageDataByAngle(workingRgba, deskewAngleDeg);
    }
  }

  const hasGrayOps =
    config.grayscale ||
    Math.abs(config.gamma - 1.0) > 1e-3 ||
    config.clahe ||
    config.denoise !== 'none' ||
    (config.sharpen && config.sharpenAmount > 0) ||
    config.removeShadow ||
    config.morphology !== 'none' ||
    config.threshold !== 'none';

  let finalGray = rgbaToGray(workingRgba);
  let processedImageData: ImageData;

  if (!hasGrayOps) {
    processedImageData = workingRgba;
  } else {
    // 3. Grayscale / Luminance (Ch.5)
    let gray = finalGray;

    // 4. Gamma & CLAHE (Ch.2)
    if (Math.abs(config.gamma - 1.0) > 1e-3) {
      gray = applyGammaLut(gray, config.gamma);
    }
    if (config.clahe) {
      gray = applyClahe(gray, width, height, config.claheClipLimit);
    }

    // 5. Denoise & Sharpen (Ch.3)
    if (config.denoise === 'gaussian') {
      gray = applyGaussianBlur(gray, width, height);
    } else if (config.denoise === 'median') {
      gray = applyMedianFilter3x3(gray, width, height);
    }
    if (config.sharpen && config.sharpenAmount > 0) {
      gray = applyUnsharpMask(gray, width, height, config.sharpenAmount);
    }

    // 6. Remove Shadow & Morphology (Ch.6)
    if (config.removeShadow) {
      gray = removeUnevenIllumination(gray, width, height);
    }
    if (config.morphology === 'open') {
      gray = openGray(gray, width, height, 3);
    } else if (config.morphology === 'close') {
      gray = closeGray(gray, width, height, 3);
    }

    // 7. Threshold (Ch.7)
    if (config.threshold === 'otsu') {
      gray = applyOtsuThreshold(gray);
    } else if (config.threshold === 'adaptive') {
      gray = applyAdaptiveThreshold(gray, width, height);
    }

    finalGray = gray;
    processedImageData = grayToRgba(gray, width, height, workingRgba.data);
  }

  // 8. Text-Line Boxes (Ch.6.12 / Ch.7)
  const textLineBoxes = config.detectTextLines
    ? detectTextLineBoxes(finalGray, width, height)
    : [];

  const histogramAfter = computeHistogram(finalGray);
  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    processedImageData,
    histogramBefore,
    histogramAfter,
    deskewAngleDeg,
    textLineBoxes,
    durationMs: Math.max(0, end - start),
  };
}
