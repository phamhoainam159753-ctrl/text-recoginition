import { describe, it, expect } from 'vitest';
import { vi } from '@/lib/i18n/vi';
import { en } from '@/lib/i18n/en';

describe('i18n dictionaries', () => {
  it('vi and en have identical key sets with non-empty strings', () => {
    const viKeys = Object.keys(vi).sort();
    const enKeys = Object.keys(en).sort();
    expect(viKeys).toEqual(enKeys);
    for (const k of viKeys) {
      expect((vi as Record<string, string>)[k].trim().length).toBeGreaterThan(0);
      expect((en as Record<string, string>)[k].trim().length).toBeGreaterThan(0);
    }
  });
});
