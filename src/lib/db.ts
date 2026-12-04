/**
 * Local persistence layer.
 *
 * Hafez stores everything on-device using IndexedDB (one key-value record per
 * collection plus a separate blob store for attachments). IndexedDB is used
 * instead of a native module so the same storage layer works in the Electron
 * shell and in the browser preview, with no server, account or network.
 */

import type { AppData } from './types';

const DB_NAME = 'hafez';
const DB_VERSION = 1;
const META_STORE = 'state';
const BLOB_STORE = 'blobs';

let dbPromise: Promise<IDBDatabase> | null = null;

const openDatabase = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE);
      if (!db.objectStoreNames.contains(BLOB_STORE)) db.createObjectStore(BLOB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
};

const runTransaction = async <T>(
  store: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> => {
  const db = await openDatabase();
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const objectStore = tx.objectStore(store);
    const request = action(objectStore);
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

export const loadAppData = async (): Promise<AppData | null> => {
  const value = await runTransaction<AppData>(META_STORE, 'readonly', (store) => store.get('app'));
  return value ?? null;
};

export const saveAppData = async (data: AppData): Promise<void> => {
  await runTransaction(META_STORE, 'readwrite', (store) => store.put(data, 'app'));
};

export const clearAppData = async (): Promise<void> => {
  await runTransaction(META_STORE, 'readwrite', (store) => store.delete('app'));
  await runTransaction(BLOB_STORE, 'readwrite', (store) => store.clear());
};

export const putBlob = async (id: string, blob: Blob): Promise<void> => {
  await runTransaction(BLOB_STORE, 'readwrite', (store) => store.put(blob, id));
};

export const getBlob = async (id: string): Promise<Blob | undefined> =>
  runTransaction<Blob>(BLOB_STORE, 'readonly', (store) => store.get(id));

export const deleteBlob = async (id: string): Promise<void> => {
  await runTransaction(BLOB_STORE, 'readwrite', (store) => store.delete(id));
};

export const estimateUsage = async (): Promise<{ usage: number; quota: number }> => {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { usage: 0, quota: 0 };
  }
  const estimate = await navigator.storage.estimate();
  return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
};
