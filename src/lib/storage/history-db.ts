import type { OcrHistoryItem } from '@/types/ocr';

const DB_NAME = 'smart-ocr-xla-db';
const DB_VERSION = 1;
const STORE_NAME = 'history';
const CREATED_AT_INDEX = 'createdAt';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex(CREATED_AT_INDEX, 'createdAt', { unique: false });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
      };
      resolve(db);
    };

    request.onerror = () => {
      reject(request.error ?? new Error('Failed to open IndexedDB.'));
    };
  });
}

async function runTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    const request = operation(store);

    let result: T | undefined;

    if (request) {
      request.onsuccess = () => {
        result = request.result;
      };
    }

    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    };

    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
    };
  });
}

export async function saveHistoryItem(item: OcrHistoryItem): Promise<void> {
  await runTransaction('readwrite', (store) => store.put(item));
}

export async function listHistoryItems(query?: string): Promise<OcrHistoryItem[]> {
  if (typeof indexedDB === 'undefined') {
    return [];
  }

  const items = (await runTransaction<OcrHistoryItem[]>('readonly', (store) =>
    store.getAll()
  )) ?? [];

  const sorted = [...items].sort((a, b) => b.createdAt - a.createdAt);
  const trimmed = query?.trim().toLocaleLowerCase();

  if (!trimmed) {
    return sorted;
  }

  return sorted.filter((item) => {
    const textMatch = item.text.toLocaleLowerCase().includes(trimmed);
    const fileMatch = item.fileName.toLocaleLowerCase().includes(trimmed);
    return textMatch || fileMatch;
  });
}

export async function updateHistoryText(id: string, text: string): Promise<void> {
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);

    getReq.onsuccess = () => {
      const existing = getReq.result as OcrHistoryItem | undefined;
      if (existing) {
        store.put({ ...existing, text });
      }
    };

    tx.oncomplete = () => {
      db.close();
      resolve();
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to update history item.'));
    };

    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error('History update transaction aborted.'));
    };
  });
}

export async function deleteHistoryItem(id: string): Promise<void> {
  await runTransaction('readwrite', (store) => store.delete(id));
}

export async function clearHistory(): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return;
  }
  await runTransaction('readwrite', (store) => store.clear());
}
