import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';
import {
  countWords,
  buildExportFilename,
  copyTextToClipboard,
  downloadTextFile,
} from '@/lib/export/text-export';

describe('text-export', () => {
  describe('countWords', () => {
    it('counts Vietnamese words separated by spaces', () => {
      expect(countWords('Xin chào thế giới')).toBe(4);
    });

    it('returns 0 for whitespace-only or empty strings', () => {
      expect(countWords('   ')).toBe(0);
      expect(countWords('')).toBe(0);
      expect(countWords('\n\t  ')).toBe(0);
    });

    it('handles multiple spaces and newlines', () => {
      expect(countWords('  Một   hai \n ba  ')).toBe(3);
    });
  });

  describe('buildExportFilename', () => {
    it('replaces existing extension with target extension', () => {
      expect(buildExportFilename('hoa-don.jpg', 'md')).toBe('hoa-don.md');
      expect(buildExportFilename('scan.document.png', 'txt')).toBe(
        'scan.document.txt'
      );
    });

    it('falls back to ocr-result when originalName is empty or whitespace', () => {
      expect(buildExportFilename('', 'txt')).toBe('ocr-result.txt');
      expect(buildExportFilename('   ', 'md')).toBe('ocr-result.md');
    });

    it('appends extension when originalName has no extension', () => {
      expect(buildExportFilename('tai-lieu', 'txt')).toBe('tai-lieu.txt');
    });
  });

  describe('copyTextToClipboard', () => {
    const originalClipboard = navigator.clipboard;

    afterEach(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: originalClipboard,
        configurable: true,
      });
      vi.restoreAllMocks();
    });

    it('copies text using navigator.clipboard.writeText and returns true', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });

      const result = await copyTextToClipboard('Nội dung OCR');
      expect(result).toBe(true);
      expect(writeText).toHaveBeenCalledWith('Nội dung OCR');
    });

    it('returns false safely when clipboard write fails and fallback is unavailable', async () => {
      const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'));
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });

      const result = await copyTextToClipboard('Nội dung OCR');
      expect(result).toBe(false);
    });
  });

  describe('downloadTextFile', () => {
    let createObjectURLSpy: MockInstance<(obj: Blob | MediaSource) => string>;
    let revokeObjectURLSpy: MockInstance<(url: string) => void>;
    let clickSpy: MockInstance<() => void>;

    beforeEach(() => {
      if (!URL.createObjectURL) {
        URL.createObjectURL = vi.fn();
      }
      if (!URL.revokeObjectURL) {
        URL.revokeObjectURL = vi.fn();
      }
      createObjectURLSpy = vi
        .spyOn(URL, 'createObjectURL')
        .mockReturnValue('blob:mock-url');
      revokeObjectURLSpy = vi
        .spyOn(URL, 'revokeObjectURL')
        .mockImplementation(() => {});
      clickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('creates UTF-8 Blob, triggers anchor download, and revokes object URL for txt', () => {
      downloadTextFile('Xin chào', 'ket-qua.txt', 'txt');

      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
      const blob = createObjectURLSpy.mock.calls[0][0] as Blob;
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('text/plain;charset=utf-8');
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url');
    });

    it('uses text/markdown;charset=utf-8 for md exports', () => {
      downloadTextFile('# Tiêu đề', 'ket-qua.md', 'md');

      const blob = createObjectURLSpy.mock.calls[0][0] as Blob;
      expect(blob.type).toBe('text/markdown;charset=utf-8');
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url');
    });
  });
});
