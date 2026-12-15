import type { OcrMode } from '@/types/ocr';

const BASE_INSTRUCTION =
  'Transcribe all visible text in this image verbatim. Preserve all Vietnamese diacritics, spelling, numbers, and punctuation exactly as shown. Do not translate, summarize, or add commentary.';

const PROMPTS: Record<OcrMode, string> = {
  auto: `${BASE_INSTRUCTION} Choose the cleanest layout that reflects the original document structure (paragraphs, lists, or tables where clearly present).`,
  plain: `${BASE_INSTRUCTION} Output plain text only without Markdown formatting (no headings, no bold/italics, no bullet syntax, and no Markdown tables).`,
  structured: `${BASE_INSTRUCTION} Format the output using Markdown, preserving headings, lists, and Markdown tables to reflect the document layout.`,
};

export function getOcrPrompt(mode: OcrMode): string {
  return PROMPTS[mode];
}
