import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { diffItems } from '../../state/changes';
import type { Repository } from '../../storage/ports';

/** How a pure reducer maps onto a stored collection. */
export interface StoreSpec<S, A, T extends { readonly id: string }> {
  readonly empty: S;
  readonly reduce: (state: S, action: A) => S;
  readonly items: (state: S) => ReadonlyMap<string, T>;
  /** The action that replaces everything with what storage holds. */
  readonly sync: (items: readonly T[]) => A;
}

export interface SyncedStore<S, A> {
  readonly state: S;
  /** False until storage has answered once. */
  readonly ready: boolean;
  /** Applies an action locally right away and persists it. Returns false if nothing changed. */
  readonly dispatch: (action: A) => boolean;
}

/**
 * Connects a pure reducer to a storage repository. Local changes show instantly;
 * snapshots from storage are applied only when no write of ours is in flight, so an
 * older snapshot never overwrites a newer local change.
 */
export function useSyncedStore<S, A, T extends { readonly id: string }>(
  repo: Repository<T> | null,
  spec: StoreSpec<S, A, T>,
): SyncedStore<S, A> {
  const [state, setState] = useState<S>(spec.empty);
  const [ready, setReady] = useState(false);
  const current = useRef(state);
  const pending = useRef(0);
  const loaded = useRef(false);
  const { reduce, items, sync } = spec;

  const apply = useCallback((next: S) => {
    current.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    if (!repo) return;
    return repo.subscribe((list) => {
      loaded.current = true;
      setReady(true);
      if (pending.current > 0) return;
      apply(reduce(current.current, sync(list)));
    });
  }, [repo, apply, reduce, sync]);

  const persist = useCallback(
    async (prev: S, next: S) => {
      if (!repo) return;
      const { put, remove } = diffItems(items(prev), items(next));
      pending.current++;
      try {
        await Promise.all([
          ...put.map((item) => repo.put(item)),
          ...remove.map((id) => repo.remove(id)),
        ]);
      } catch (error) {
        console.error('Lo de Hoy: could not save a change', error);
      } finally {
        pending.current--;
      }
      if (pending.current === 0) apply(reduce(current.current, sync(await repo.list())));
    },
    [repo, apply, reduce, items, sync],
  );

  const dispatch = useCallback(
    (action: A) => {
      // Changes made before the first load would be overwritten by it.
      if (!loaded.current) return false;
      const prev = current.current;
      const next = reduce(prev, action);
      if (next === prev) return false;
      apply(next);
      void persist(prev, next);
      return true;
    },
    [apply, persist, reduce],
  );

  return { state, ready, dispatch };
}
