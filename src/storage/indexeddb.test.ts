import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { createIndexedDbRepository, openDatabase } from './indexeddb';

interface Item {
  readonly id: string;
  readonly n: number;
}

const freshDb = () => openDatabase(new IDBFactory(), `test-${Math.random()}`);
const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('IndexedDB repository', () => {
  it('stores, reads, updates and removes', async () => {
    const repo = createIndexedDbRepository<Item>(await freshDb(), 'tasks');
    await repo.put({ id: 'a', n: 1 });
    await repo.put({ id: 'b', n: 2 });
    await repo.put({ id: 'a', n: 3 });
    expect(await repo.get('a')).toEqual({ id: 'a', n: 3 });
    expect((await repo.list()).map((i) => i.id).sort()).toEqual(['a', 'b']);
    await repo.remove('a');
    expect(await repo.get('a')).toBeUndefined();
  });

  it('keeps data across connections', async () => {
    const factory = new IDBFactory();
    const first = createIndexedDbRepository<Item>(await openDatabase(factory, 'shared'), 'tasks');
    await first.put({ id: 'kept', n: 1 });
    const second = createIndexedDbRepository<Item>(await openDatabase(factory, 'shared'), 'tasks');
    expect(await second.get('kept')).toEqual({ id: 'kept', n: 1 });
  });

  it('notifies subscribers with the current items', async () => {
    const repo = createIndexedDbRepository<Item>(await freshDb(), 'tasks');
    const seen: number[] = [];
    const unsubscribe = repo.subscribe((items) => seen.push(items.length));
    await tick();
    await repo.put({ id: 'a', n: 1 });
    unsubscribe();
    await repo.put({ id: 'b', n: 2 });
    expect(seen).toEqual([0, 1]);
  });
});
