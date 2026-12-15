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
    claheClipLimit: 1.5,
    denoise: 'none',
    sharpen: true,
    sharpenAmount: 0.5,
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
    clahe: true,
    claheClipLimit: 1.4,
    denoise: 'none',
    sharpen: true,
    sharpenAmount: 0.4,
    removeShadow: true,
    morphology: 'none',
    threshold: 'none',
    autoDeskew: false,
    detectTextLines: true,
  },
  'low-light': {
    preset: 'low-light',
    whiteBalance: true,
    grayscale: true,
    gamma: 0.7,
    clahe: true,
    claheClipLimit: 2.0,
    denoise: 'none',
    sharpen: true,
    sharpenAmount: 0.5,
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
    denoise: 'none',
    sharpen: true,
    sharpenAmount: 0.4,
    removeShadow: false,
    morphology: 'none',
    threshold: 'adaptive',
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
