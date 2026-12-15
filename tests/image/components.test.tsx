import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { PresetBar } from '@/components/dip/PresetBar';
import { HistogramChart } from '@/components/dip/HistogramChart';
import { CameraModal } from '@/components/input/CameraModal';
import { vi as viDict } from '@/lib/i18n/vi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PresetBar', () => {
  it('renders all 5 presets and calls onSelectPreset("remove-shadow") on click', () => {
    const onSelectPreset = vi.fn();
    render(<PresetBar activePreset="original" onSelectPreset={onSelectPreset} />);

    expect(screen.getByText(viDict.presetOriginal)).toBeInTheDocument();
    expect(screen.getByText(viDict.presetDocument)).toBeInTheDocument();
    expect(screen.getByText(viDict.presetRemoveShadow)).toBeInTheDocument();
    expect(screen.getByText(viDict.presetLowLight)).toBeInTheDocument();
    expect(screen.getByText(viDict.presetBinarize)).toBeInTheDocument();

    fireEvent.click(screen.getByText(viDict.presetRemoveShadow));
    expect(onSelectPreset).toHaveBeenCalledTimes(1);
    expect(onSelectPreset).toHaveBeenCalledWith('remove-shadow');
  });
});

describe('HistogramChart', () => {
  it('renders SVG paths for 256-bin histogramBefore and histogramAfter', () => {
    const before = Array.from({ length: 256 }, (_, i) => i);
    const after = Array.from({ length: 256 }, (_, i) => 255 - i);
    const { container } = render(
      <HistogramChart histogramBefore={before} histogramAfter={after} />
    );

    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    const paths = container.querySelectorAll('svg path');
    expect(paths.length).toBeGreaterThanOrEqual(2);
    expect(paths[0].getAttribute('d')).toBeTruthy();
    expect(paths[1].getAttribute('d')).toBeTruthy();
  });

  it('handles empty arrays gracefully without crashing', () => {
    render(<HistogramChart histogramBefore={[]} histogramAfter={[]} />);
    expect(screen.getByText(viDict.histogramEmpty)).toBeInTheDocument();
  });
});

describe('CameraModal', () => {
  it('displays localized error message when getUserMedia rejects with NotAllowedError', async () => {
    const notAllowedErr = new DOMException('Permission denied', 'NotAllowedError');
    const getUserMedia = vi.fn().mockRejectedValue(notAllowedErr);

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    render(
      <CameraModal
        isOpen={true}
        onClose={vi.fn()}
        onCapture={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(viDict.cameraErrorDenied)).toBeInTheDocument();
    });
  });
});
