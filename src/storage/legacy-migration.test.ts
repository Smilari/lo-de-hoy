import { describe, expect, it } from 'vitest';
import { toLocalDate } from '../domain/date';
import type { Goal } from '../domain/goal';
import type { Review } from '../domain/review';
import type { RoutineStep } from '../domain/routine';
import type { Task } from '../domain/task';
import type { ArtifactDb, ArtifactDocSnapshot } from './artifact-db';
import { migrateFromLegacy } from './legacy-migration';
import { createMemoryRepository } from './memory';

/** A database with several collections, each a map of documents. */
function fakeDb(initial: Record<string, Record<string, Record<string, unknown>>>) {
  const collections = new Map(
    Object.entries(initial).map(([path, docs]) => [path, new Map(Object.entries(docs))]),
  );
  const docsOf = (path: string) => {
    const existing = collections.get(path);
    if (existing) return existing;
    const created = new Map<string, Record<string, unknown>>();
    collections.set(path, created);
    return created;
  };
  const snap = (path: string, id: string): ArtifactDocSnapshot => ({
    id,
    exists: docsOf(path).has(id),
    data: () => docsOf(path).get(id),
  });
  const db: ArtifactDb = {
    collection: (path) => {
      // As in Claude's database, an even number of segments names a document.
      if (path.split('/').length % 2 === 0) throw new Error(`${path} is not a collection`);
      return collectionAt(path);
    },
  };
  const collectionAt = (path: string): ReturnType<ArtifactDb['collection']> => ({
    get: () => Promise.resolve({ docs: [...docsOf(path).keys()].map((id) => snap(path, id)) }),
    onSnapshot: () => () => undefined,
    doc: (id) => ({
      get: () => Promise.resolve(snap(path, id)),
      set: (data) => {
        docsOf(path).set(id, data);
        return Promise.resolve();
      },
      delete: () => {
        docsOf(path).delete(id);
        return Promise.resolve();
      },
    }),
  });
  return { db, collections };
}

/** Where the app keeps its marker, under the person's own lists. */
const META = 'data/users/u/lists/meta';
const toDay = (iso: string) => toLocalDate(new Date(iso));
const repos = () => ({
  tasks: createMemoryRepository<Task>(),
  goals: createMemoryRepository<Goal>(),
  reviews: createMemoryRepository<Review>(),
  routine: createMemoryRepository<RoutineStep>(),
});

const OLD = {
  tareas: {
    a: {
      t: 'Pay the bills',
      creada: '2026-11-20T10:00:00.000Z',
      abierta: true,
      due: '2026-12-20',
      rep: 'mes',
      dia: 20,
    },
    b: {
      t: 'Call',
      creada: '2026-12-01T10:00:00.000Z',
      abierta: false,
      fin: '2026-12-02T10:00:00.000Z',
    },
    c: { t: 'Let go', creada: '2026-12-01T10:00:00.000Z', abierta: false, soltada: true },
  },
  objetivos: {
    'o-pais': { t: 'Move abroad', creada: '2026-12-13T15:48:01.000Z', hito: 'First step' },
  },
  repaso: { '2026-12-13': { tareas: true } },
};

describe('migration from the previous Lo de Hoy', () => {
  it('copies its tasks, goals and reviews once and leaves its collections alone', async () => {
    const { db, collections } = fakeDb(structuredClone(OLD));
    const target = repos();
    const result = await migrateFromLegacy(db, META, target, toDay, 'now');
    expect(result).toEqual({ tasks: 2, goals: 1, reviews: 1, routine: 3 });
    expect((await target.reviews.list())[0]?.ticked).toEqual(['guided']);
    expect((await target.tasks.list()).length).toBe(result?.tasks);
    expect((await target.goals.list())[0]).toMatchObject({ id: 'o-pais', title: 'Move abroad' });
    expect(collections.get('tareas')?.size).toBe(3);
    expect(collections.get(META)?.get('legacy-migration')).toMatchObject({ letGo: 1 });

    // A second load does nothing.
    expect(await migrateFromLegacy(db, META, target, toDay, 'later')).toBeNull();
  });

  it('starts no routine for someone who never used the previous version', async () => {
    const { db } = fakeDb({});
    const target = repos();
    expect(await migrateFromLegacy(db, META, target, toDay, 'now')).toMatchObject({
      routine: 0,
    });
    expect(await target.routine.list()).toEqual([]);
  });

  it('does nothing when the new lists already hold data', async () => {
    const { db } = fakeDb(structuredClone(OLD));
    const target = repos();
    await target.goals.put({
      id: 'g',
      title: 'Already here',
    } as unknown as Goal);
    expect(await migrateFromLegacy(db, META, target, toDay, 'now')).toBeNull();
    expect(await target.tasks.list()).toEqual([]);
  });
});
