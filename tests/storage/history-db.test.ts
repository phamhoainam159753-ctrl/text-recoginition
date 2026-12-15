import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearHistory,
  deleteHistoryItem,
  listHistoryItems,
  saveHistoryItem,
  updateHistoryText,
} from '@/lib/storage/history-db';
import type { OcrHistoryItem } from '@/types/ocr';

function makeItem(overrides: Partial<OcrHistoryItem> = {}): OcrHistoryItem {
  return {
    id: overrides.id ?? 'item-1',
    createdAt: overrides.createdAt ?? 1000,
    fileName: overrides.fileName ?? 'document.png',
    thumbnailDataUrl: overrides.thumbnailDataUrl ?? 'data:image/png;base64,abc',
    mode: overrides.mode ?? 'auto',
    dipPreset: overrides.dipPreset ?? 'document',
    text: overrides.text ?? 'Sample recognized text',
  };
}

describe('history-db', () => {
  beforeEach(async () => {
    await clearHistory();
  });

  it('saves items and lists them sorted descending by createdAt', async () => {
    const older = makeItem({ id: 'old', createdAt: 1000, text: 'First' });
    const newest = makeItem({ id: 'new', createdAt: 3000, text: 'Third' });
    const middle = makeItem({ id: 'mid', createdAt: 2000, text: 'Second' });

    await saveHistoryItem(older);
    await saveHistoryItem(newest);
    await saveHistoryItem(middle);

    const items = await listHistoryItems();
    expect(items.map((item) => item.id)).toEqual(['new', 'mid', 'old']);
  });

  it('filters items case-insensitively by Vietnamese text or fileName', async () => {
    await saveHistoryItem(
      makeItem({
        id: '1',
        createdAt: 1000,
        fileName: 'scan-01.png',
        text: 'Hóa Đơn Bán Hàng số 123',
      })
    );
    await saveHistoryItem(
      makeItem({
        id: '2',
        createdAt: 2000,
        fileName: 'Hóa Đơn_tháng_12.jpg',
        text: 'Tổng cộng: 500.000đ',
      })
    );
    await saveHistoryItem(
      makeItem({
        id: '3',
        createdAt: 3000,
        fileName: 'notes.webp',
        text: 'Ghi chú bài giảng XLA',
      })
    );

    const filtered = await listHistoryItems('hóa đơn');
    expect(filtered.map((item) => item.id)).toEqual(['2', '1']);
  });

  it('updates text for an existing item and resolves cleanly for non-existent ID', async () => {
    await saveHistoryItem(makeItem({ id: 'edit-1', text: 'old text' }));

    await updateHistoryText('edit-1', 'new text');
    const items = await listHistoryItems();
    expect(items).toHaveLength(1);
    expect(items[0].text).toBe('new text');

    await expect(updateHistoryText('missing-id', 'ignored')).resolves.toBeUndefined();
  });

  it('deletes an existing item and resolves cleanly for non-existent ID', async () => {
    await saveHistoryItem(makeItem({ id: 'del-1' }));
    await saveHistoryItem(makeItem({ id: 'keep-1', createdAt: 2000 }));

    await deleteHistoryItem('del-1');
    const items = await listHistoryItems();
    expect(items.map((item) => item.id)).toEqual(['keep-1']);

    await expect(deleteHistoryItem('missing-id')).resolves.toBeUndefined();
  });

  it('clears all history items', async () => {
    await saveHistoryItem(makeItem({ id: 'a' }));
    await saveHistoryItem(makeItem({ id: 'b', createdAt: 2000 }));

    await clearHistory();
    const items = await listHistoryItems();
    expect(items).toEqual([]);
  });
});
