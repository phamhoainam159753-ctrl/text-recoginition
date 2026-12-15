import { describe, expect, it } from 'vitest';
import { getOcrPrompt } from '@/lib/ocr/prompts';
import type { OcrMode } from '@/types/ocr';

const MODES: OcrMode[] = ['auto', 'plain', 'structured'];

describe('getOcrPrompt', () => {
  it('returns distinct non-empty prompts for auto, plain, and structured modes', () => {
    const prompts = MODES.map((mode) => getOcrPrompt(mode));

    for (const prompt of prompts) {
      expect(typeof prompt).toBe('string');
      expect(prompt.trim().length).toBeGreaterThan(0);
    }

    expect(new Set(prompts).size).toBe(MODES.length);
  });

  it('instructs preserving Markdown tables and headings in structured mode', () => {
    const prompt = getOcrPrompt('structured');
    expect(prompt).toMatch(/markdown/i);
    expect(prompt).toMatch(/table/i);
    expect(prompt).toMatch(/heading/i);
  });

  it('instructs plain text only without Markdown formatting in plain mode', () => {
    const prompt = getOcrPrompt('plain');
    expect(prompt).toMatch(/plain text/i);
    expect(prompt).toMatch(/without.*markdown|no markdown/i);
  });

  it('instructs preserving Vietnamese diacritics verbatim without translating or summarizing in all modes', () => {
    for (const mode of MODES) {
      const prompt = getOcrPrompt(mode);
      expect(prompt).toMatch(/vietnamese/i);
      expect(prompt).toMatch(/diacritic/i);
      expect(prompt).toMatch(/verbatim/i);
      expect(prompt).toMatch(/translat/i);
      expect(prompt).toMatch(/summariz/i);
    }
  });
});
