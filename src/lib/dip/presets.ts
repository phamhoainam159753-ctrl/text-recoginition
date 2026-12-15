import type { DipPipelineConfig, DipPresetId } from '@/types/dip';

export const DIP_PRESETS: Record<
  Exclude<DipPresetId, 'custom'>,
  DipPipelineConfig
> = {
  original: {
    preset: 'original',
    whiteBalance: false,
    grayscale: false,
    gamma: 1.0,
    clahe: false,
    claheClipLimit: 2.0,
    denoise: 'none',
    sharpen: false,
    sharpenAmount: 0,
    removeShadow: false,
    morphology: 'none',
    threshold: 'none',
    autoDeskew: false,
    detectTextLines: false,
  },
  document: {
    preset: 'document',
    whiteBalance: true,
    grayscale: true,
    gamma: 1.0,
    clahe: true,
    claheClipLimit: 2.0,
    denoise: 'gaussian',
    sharpen: true,
    sharpenAmount: 0.6,
    removeShadow: false,
    morphology: 'none',
    threshold: 'none',
    autoDeskew: true,
    detectTextLines: true,
  },
  'remove-shadow': {
    preset: 'remove-shadow',
    whiteBalance: true,
    grayscale: true,
    gamma: 1.0,
    clahe: false,
    claheClipLimit: 2.0,
    denoise: 'median',
    sharpen: false,
    sharpenAmount: 0,
    removeShadow: true,
    morphology: 'none',
    threshold: 'adaptive',
    autoDeskew: false,
    detectTextLines: true,
  },
  'low-light': {
    preset: 'low-light',
    whiteBalance: true,
    grayscale: true,
    gamma: 0.6,
    clahe: true,
    claheClipLimit: 2.5,
    denoise: 'median',
    sharpen: true,
    sharpenAmount: 0.8,
    removeShadow: false,
    morphology: 'none',
    threshold: 'none',
    autoDeskew: false,
    detectTextLines: true,
  },
  binarize: {
    preset: 'binarize',
    whiteBalance: false,
    grayscale: true,
    gamma: 1.0,
    clahe: false,
    claheClipLimit: 2.0,
    denoise: 'gaussian',
    sharpen: false,
    sharpenAmount: 0,
    removeShadow: false,
    morphology: 'open',
    threshold: 'otsu',
    autoDeskew: false,
    detectTextLines: true,
  },
};

export function getPresetConfig(id: DipPresetId): DipPipelineConfig {
  if (id === 'custom') {
    return { ...DIP_PRESETS.document, preset: 'custom' };
  }
  return { ...DIP_PRESETS[id] };
}
