import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { ResultPanel } from '@/components/output/ResultPanel';
import { vi as viDict } from '@/lib/i18n/vi';

describe('ResultPanel', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const baseProps = {
    text: 'Xin chào thế giới',
    onTextChange: vi.fn(),
    mode: 'auto' as const,
    onModeChange: vi.fn(),
    fileName: 'hoa-don.jpg',
    isLoading: false,
    error: null,
  };

  it('renders editable textarea bound to text and updates via onTextChange', () => {
    const onTextChange = vi.fn();
    render(<ResultPanel {...baseProps} onTextChange={onTextChange} />);

    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
    expect(textarea).toHaveValue('Xin chào thế giới');

    fireEvent.change(textarea, { target: { value: 'Nội dung mới' } });
    expect(onTextChange).toHaveBeenCalledWith('Nội dung mới');
  });

  it('shows loading indicator when isLoading is true', () => {
    render(<ResultPanel {...baseProps} isLoading={true} />);

    expect(screen.getByText(viDict.ocrLoadingMessage)).toBeInTheDocument();
  });

  it('displays error banner when error is set', () => {
    render(<ResultPanel {...baseProps} error="Lỗi kết nối OCR" />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Lỗi kết nối OCR');
  });

  it('disables Copy and Download buttons when text is empty or whitespace', () => {
    render(<ResultPanel {...baseProps} text="   " />);

    const copyBtn = screen.getByRole('button', { name: viDict.copyText });
    const txtBtn = screen.getByRole('button', { name: viDict.downloadTxt });
    const mdBtn = screen.getByRole('button', { name: viDict.downloadMd });

    expect(copyBtn).toBeDisabled();
    expect(txtBtn).toBeDisabled();
    expect(mdBtn).toBeDisabled();
  });

  it('displays word/character counts and timing badges when provided', () => {
    render(
      <ResultPanel
        {...baseProps}
        dipDurationMs={45}
        ocrDurationMs={820}
      />
    );

    expect(screen.getByText(/4\s+từ/)).toBeInTheDocument();
    expect(screen.getByText(/17\s+ký tự/)).toBeInTheDocument();
    expect(screen.getByText(/XLA:\s*45\s*ms/i)).toBeInTheDocument();
    expect(screen.getByText(/OCR:\s*820\s*ms/i)).toBeInTheDocument();
  });
});
