import type { Repository } from './ports';

/** In-memory adapter: used in tests and as a safe fallback when no storage is available. */
export function createMemoryRepository<T extends { readonly id: string }>(
  initial: readonly T[] = [],
): Repository<T> {
  const items = new Map(initial.map((item) => [item.id, item]));
  const listeners = new Set<(items: readonly T[]) => void>();

  const snapshot = (): readonly T[] => [...items.values()];
  const notify = () => {
    const current = snapshot();
    for (const listener of listeners) listener(current);
  };

  return {
    list: () => Promise.resolve(snapshot()),
    get: (id) => Promise.resolve(items.get(id)),
    put(item) {
      items.set(item.id, item);
      notify();
      return Promise.resolve();
    },
    remove(id) {
      if (items.delete(id)) notify();
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      listener(snapshot());
      return () => listeners.delete(listener);
    },
  };
}
