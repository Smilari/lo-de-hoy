/**
 * Shared machinery for collections kept as a map of items with single-step undo.
 * `before` holds the previous version of every item an action touched (null: it did not exist).
 */
export interface UndoStep<K, T> {
  readonly kind: string;
  readonly before: readonly (readonly [K, T | null])[];
}

export interface Changed<K, T> {
  readonly items: ReadonlyMap<K, T>;
  readonly undo: UndoStep<K, T>;
}

/** Applies new versions (null deletes) and remembers what they replaced. */
export function applyChanges<K, T>(
  items: ReadonlyMap<K, T>,
  kind: string,
  next: readonly (readonly [K, T | null])[],
): Changed<K, T> {
  const map = new Map(items);
  const before: (readonly [K, T | null])[] = [];
  for (const [id, item] of next) {
    before.push([id, items.get(id) ?? null]);
    if (item) map.set(id, item);
    else map.delete(id);
  }
  return { items: map, undo: { kind, before } };
}

/** Puts back what an undo step remembers. */
export function revert<K, T>(items: ReadonlyMap<K, T>, step: UndoStep<K, T>): Map<K, T> {
  const map = new Map(items);
  for (const [id, item] of step.before) {
    if (item) map.set(id, item);
    else map.delete(id);
  }
  return map;
}

/** Items that differ between two maps: what storage needs to write or delete. */
export function diffItems<K, T>(
  prev: ReadonlyMap<K, T>,
  next: ReadonlyMap<K, T>,
): { put: T[]; remove: K[] } {
  const put: T[] = [];
  const remove: K[] = [];
  for (const [id, item] of next) if (prev.get(id) !== item) put.push(item);
  for (const id of prev.keys()) if (!next.has(id)) remove.push(id);
  return { put, remove };
}
