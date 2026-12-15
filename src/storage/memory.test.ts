import { describe, expect, it, vi } from 'vitest';
import { createMemoryRepository } from './memory';

describe('memory repository', () => {
  it('stores, lists and removes items', async () => {
    const repo = createMemoryRepository([{ id: 'a', n: 1 }]);
    await repo.put({ id: 'b', n: 2 });
    expect((await repo.list()).map((i) => i.id)).toEqual(['a', 'b']);
    await repo.remove('a');
    expect(await repo.get('a')).toBeUndefined();
  });

  it('notifies subscribers until they unsubscribe', async () => {
    const repo = createMemoryRepository<{ id: string }>();
    const listener = vi.fn();
    const unsubscribe = repo.subscribe(listener);
    await repo.put({ id: 'a' });
    unsubscribe();
    await repo.put({ id: 'b' });
    expect(listener).toHaveBeenCalledTimes(2); // initial snapshot + one change
  });
});
