/**
 * Storage port. The app depends on this interface only; each platform provides an
 * adapter (in-memory for tests, browser storage for the web/APK, Claude's database
 * when running as an artifact). See docs/adr/0003-ports-and-adapters.md.
 */
export interface Repository<T extends { readonly id: string }> {
  list(): Promise<readonly T[]>;
  get(id: string): Promise<T | undefined>;
  put(item: T): Promise<void>;
  remove(id: string): Promise<void>;
  /** Notifies on every change (local or remote). Returns an unsubscribe function. */
  subscribe(listener: (items: readonly T[]) => void): () => void;
}

/**
 * Small per-device values (preferences, a running timer). Synchronous and best effort:
 * reads may return anything (or nothing) and must be validated.
 */
export interface KeyValueStore {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
}
