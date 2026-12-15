import type { Repository } from './ports';

/**
 * The subset of the Claude artifact database API that the app uses
 * (`await claude.use('db')`). Typed locally so the rest of the app never depends on it.
 */
export interface ArtifactDb {
  collection(path: string): ArtifactCollection;
}

interface ArtifactCollection {
  doc(id: string): ArtifactDoc;
  get(): Promise<ArtifactQuerySnapshot>;
  onSnapshot(
    next: (snap: ArtifactQuerySnapshot) => void,
    error?: (e: { code: string }) => void,
  ): () => void;
}

interface ArtifactDoc {
  get(): Promise<ArtifactDocSnapshot>;
  set(data: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
}

export interface ArtifactDocSnapshot {
  readonly id: string;
  readonly exists: boolean;
  data(): Record<string, unknown> | undefined;
}

export interface ArtifactQuerySnapshot {
  readonly docs: readonly ArtifactDocSnapshot[];
}

const TRANSIENT = new Set(['unavailable', 'rate_limited']);
const isTransient = (e: unknown) =>
  typeof e === 'object' && e !== null && TRANSIENT.has(String((e as { code?: unknown }).code));

/** Retries transient failures with growing pauses (an import writes many documents). */
async function withRetry<T>(call: () => Promise<T>, attempts = 4): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (e) {
      if (!isTransient(e) || attempt >= attempts) throw e;
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt + Math.random() * 400));
    }
  }
}

/** Runs at most `limit` tasks at a time, in order. */
function limiter(limit: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (active >= limit) await new Promise<void>((resolve) => waiting.push(resolve));
    active++;
    try {
      return await task();
    } finally {
      active--;
      waiting.shift()?.();
    }
  };
}

/** Writes in flight at once, across documents. */
const MAX_PARALLEL_WRITES = 6;

/**
 * Adapter for the database of a Claude artifact: one document per item in `collection`.
 * Data read back is untrusted, so every document goes through `decode`.
 * Writes to the same document are queued so only one is in flight at a time.
 */
export function createArtifactDbRepository<T extends { readonly id: string }>(
  db: ArtifactDb,
  collection: string,
  decode: (raw: unknown) => T | null,
): Repository<T> {
  const ref = db.collection(collection);
  const queues = new Map<string, Promise<void>>();
  const limit = limiter(MAX_PARALLEL_WRITES);

  const read = (snap: ArtifactQuerySnapshot): readonly T[] =>
    snap.docs.flatMap((doc) => {
      const item = doc.exists ? decode({ ...doc.data(), id: doc.id }) : null;
      return item ? [item] : [];
    });

  const enqueue = (id: string, write: () => Promise<void>): Promise<void> => {
    const next = (queues.get(id) ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => limit(() => withRetry(write)));
    queues.set(id, next);
    return next;
  };

  return {
    list: async () => read(await withRetry(() => ref.get())),
    async get(id) {
      const doc = await withRetry(() => ref.doc(id).get());
      return doc.exists ? (decode({ ...doc.data(), id: doc.id }) ?? undefined) : undefined;
    },
    put: (item) => enqueue(item.id, () => ref.doc(item.id).set({ ...item })),
    remove: (id) => enqueue(id, () => ref.doc(id).delete()),
    subscribe: (listener) =>
      ref.onSnapshot(
        (snap) => {
          listener(read(snap));
        },
        (error) => {
          console.error('Lo de Hoy: the artifact database stopped syncing', error.code);
        },
      ),
  };
}
