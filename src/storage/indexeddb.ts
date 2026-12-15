import type { Repository } from './ports';

const DB_NAME = 'lo-de-hoy';
const DB_VERSION = 2;
/** Every object store the app uses. Adding one means bumping DB_VERSION. */
export const STORES = ['tasks', 'goals', 'reviews', 'routine'] as const;
export type StoreName = (typeof STORES)[number];

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      reject(req.error ?? new Error('IndexedDB request failed'));
    };
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => {
      resolve();
    };
    tx.onerror = () => {
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    };
    tx.onabort = () => {
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    };
  });
}

export function openDatabase(
  factory: IDBFactory = indexedDB,
  name = DB_NAME,
): Promise<IDBDatabase> {
  const req = factory.open(name, DB_VERSION);
  req.onupgradeneeded = () => {
    for (const store of STORES) {
      if (!req.result.objectStoreNames.contains(store))
        req.result.createObjectStore(store, { keyPath: 'id' });
    }
  };
  return request(req);
}

/**
 * Browser storage adapter (web, PWA, Android wrapper). Changes made in another tab
 * of the same app arrive through a BroadcastChannel and notify subscribers too.
 */
export function createIndexedDbRepository<T extends { readonly id: string }>(
  db: IDBDatabase,
  store: StoreName,
): Repository<T> {
  const listeners = new Set<(items: readonly T[]) => void>();
  const channel =
    typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(`${db.name}:${store}`);

  const list = async (): Promise<readonly T[]> =>
    (await request(db.transaction(store).objectStore(store).getAll())) as T[];

  const notify = async () => {
    if (listeners.size === 0) return;
    const items = await list();
    for (const listener of listeners) listener(items);
  };

  const write = async (change: (s: IDBObjectStore) => void) => {
    const tx = db.transaction(store, 'readwrite');
    change(tx.objectStore(store));
    await done(tx);
    channel?.postMessage('changed');
    await notify();
  };

  if (channel) {
    channel.onmessage = () => {
      void notify();
    };
  }

  return {
    list,
    async get(id) {
      return (await request(db.transaction(store).objectStore(store).get(id))) as T | undefined;
    },
    put: (item) =>
      write((s) => {
        s.put(item);
      }),
    remove: (id) =>
      write((s) => {
        s.delete(id);
      }),
    subscribe(listener) {
      listeners.add(listener);
      void list().then((items) => {
        if (listeners.has(listener)) listener(items);
      });
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
