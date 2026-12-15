import type { LocalDate } from '../domain/date';
import type { Goal } from '../domain/goal';
import type { Review } from '../domain/review';
import type { RoutineStep } from '../domain/routine';
import type { Task } from '../domain/task';
import { readLegacy } from '../domain/transfer';
import type { ArtifactDb, ArtifactQuerySnapshot } from './artifact-db';
import type { Repository } from './ports';

/** Where the previous, single-file Lo de Hoy kept its data in the same artifact. */
export const LEGACY_COLLECTIONS = {
  tasks: 'tareas',
  goals: 'objetivos',
  reviews: 'repaso',
} as const;

export interface MigrationResult {
  readonly tasks: number;
  readonly goals: number;
  readonly reviews: number;
  readonly routine: number;
}

const docsOf = (snap: ArtifactQuerySnapshot) =>
  snap.docs.map((d) => ({ id: d.id, data: d.data() ?? {} }));

/**
 * Copies the previous version's data into the new lists, once. Its own collections
 * are only read, never changed, so going back to the previous version stays possible.
 * A marker document records that it ran; it does nothing if the new lists already
 * hold data.
 */
export async function migrateFromLegacy(
  db: ArtifactDb,
  metaCollection: string,
  repos: {
    readonly tasks: Repository<Task>;
    readonly goals: Repository<Goal>;
    readonly reviews: Repository<Review>;
    readonly routine: Repository<RoutineStep>;
  },
  toDay: (iso: string) => LocalDate | null,
  now: string,
): Promise<MigrationResult | null> {
  const marker = db.collection(metaCollection).doc('legacy-migration');
  if ((await marker.get()).exists) return null;
  const existing = await Promise.all([
    repos.tasks.list(),
    repos.goals.list(),
    repos.reviews.list(),
    repos.routine.list(),
  ]);
  if (existing.some((list) => list.length > 0)) {
    await marker.set({ at: now, skipped: 'new lists already had data' });
    return null;
  }
  const [oldTasks, oldGoals, oldReviews] = await Promise.all([
    db.collection(LEGACY_COLLECTIONS.tasks).get(),
    db.collection(LEGACY_COLLECTIONS.goals).get(),
    db.collection(LEGACY_COLLECTIONS.reviews).get(),
  ]);
  const content = readLegacy(
    {
      app: 'Lo de Hoy',
      tareas: docsOf(oldTasks).map((d) => ({ ...d.data, id: d.id })),
      objetivos: docsOf(oldGoals).map((d) => ({ ...d.data, id: d.id })),
      repaso: Object.fromEntries(docsOf(oldReviews).map((d) => [d.id, d.data])),
    },
    toDay,
  );
  // Its review checklist was fixed; it becomes the routine only for someone who used it.
  const usedBefore = oldTasks.docs.length + oldGoals.docs.length + oldReviews.docs.length > 0;
  const routine = usedBefore ? content.routine : [];
  await Promise.all([
    ...content.tasks.map((t) => repos.tasks.put(t)),
    ...content.goals.map((g) => repos.goals.put(g)),
    ...content.reviews.map((r) => repos.reviews.put(r)),
    ...routine.map((s) => repos.routine.put(s)),
  ]);
  const result = {
    tasks: content.tasks.length,
    goals: content.goals.length,
    reviews: content.reviews.length,
    routine: routine.length,
  };
  await marker.set({ at: now, ...result, letGo: content.droppedSkipped });
  return result;
}
