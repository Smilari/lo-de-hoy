import { describe, expect, it } from 'vitest';
import {
  createArtifactDbRepository,
  type ArtifactDb,
  type ArtifactDocSnapshot,
} from './artifact-db';

interface Item {
  readonly id: string;
  readonly n: number;
}

/** A minimal in-memory stand-in for the artifact database. */
function fakeDb(failFirstWrite = false) {
  const docs = new Map<string, Record<string, unknown>>();
  const listeners = new Set<(snap: { docs: ArtifactDocSnapshot[] }) => void>();
  let failures = failFirstWrite ? 1 : 0;
  const snap = (id: string): ArtifactDocSnapshot => ({
    id,
    exists: docs.has(id),
    data: () => docs.get(id),
  });
  const query = () => ({ docs: [...docs.keys()].map(snap) });
  const emit = () => {
    for (const l of listeners) l(query());
  };
  const db: ArtifactDb = {
    collection: () => ({
      get: () => Promise.resolve(query()),
      onSnapshot(next) {
        listeners.add(next);
        next(query());
        return () => listeners.delete(next);
      },
      doc: (id) => ({
        get: () => Promise.resolve(snap(id)),
        set(data) {
          if (failures > 0) {
            failures--;
            return Promise.reject(Object.assign(new Error('try again'), { code: 'unavailable' }));
          }
          docs.set(id, data);
          emit();
          return Promise.resolve();
        },
        delete() {
          docs.delete(id);
          emit();
          return Promise.resolve();
        },
      }),
    }),
  };
  return { db, docs };
}

const decode = (raw: unknown): Item | null => {
  const r = raw as Partial<Item>;
  return typeof r.id === 'string' && typeof r.n === 'number' ? { id: r.id, n: r.n } : null;
};

describe('artifact database repository', () => {
  it('writes, reads and deletes documents', async () => {
    const { db } = fakeDb();
    const repo = createArtifactDbRepository(db, 'tasks', decode);
    await repo.put({ id: 'a', n: 1 });
    expect(await repo.get('a')).toEqual({ id: 'a', n: 1 });
    await repo.remove('a');
    expect(await repo.list()).toEqual([]);
  });

  it('drops documents that do not decode', async () => {
    const { db, docs } = fakeDb();
    docs.set('bad', { nope: true });
    docs.set('good', { n: 2 });
    const repo = createArtifactDbRepository(db, 'tasks', decode);
    expect(await repo.list()).toEqual([{ id: 'good', n: 2 }]);
  });

  it('retries a transient failure once', async () => {
    const { db } = fakeDb(true);
    const repo = createArtifactDbRepository(db, 'tasks', decode);
    await repo.put({ id: 'a', n: 1 });
    expect(await repo.get('a')).toEqual({ id: 'a', n: 1 });
  });

  it('delivers snapshots to subscribers', async () => {
    const { db } = fakeDb();
    const repo = createArtifactDbRepository(db, 'tasks', decode);
    const sizes: number[] = [];
    const stop = repo.subscribe((items) => sizes.push(items.length));
    await repo.put({ id: 'a', n: 1 });
    stop();
    await repo.put({ id: 'b', n: 2 });
    expect(sizes).toEqual([0, 1]);
  });
});

describe('createArtifactDbRepository write limits', () => {
  it('keeps only a few writes in flight, so a large import is not throttled', async () => {
    let active = 0;
    let peak = 0;
    const slow: ArtifactDb = {
      collection: () => ({
        get: () => Promise.resolve({ docs: [] }),
        onSnapshot: () => () => undefined,
        doc: (id) => ({
          get: () => Promise.resolve({ id, exists: false, data: () => undefined }),
          async set() {
            active++;
            peak = Math.max(peak, active);
            await new Promise((resolve) => setTimeout(resolve, 5));
            active--;
          },
          delete: () => Promise.resolve(),
        }),
      }),
    };
    const repo = createArtifactDbRepository(slow, 'items', decode);
    await Promise.all(
      Array.from({ length: 30 }, (_, i) => repo.put({ id: `i${String(i)}`, n: i })),
    );
    expect(peak).toBeLessThanOrEqual(6);
    expect(peak).toBeGreaterThan(1);
  });
});
