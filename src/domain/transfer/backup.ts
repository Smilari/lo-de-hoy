import { decodeGoal, type Goal } from '../goal';
import { decodeReview, type Review } from '../review';
import { decodeRoutineStep, type RoutineStep } from '../routine';
import { decodeTask, type Task } from '../task';

/**
 * Lo de Hoy's export file. Bump `version` when its shape changes and keep reading older
 * ones. (The previous, single-file Lo de Hoy wrote `{ app: "Lo de Hoy" }`: see
 * `legacy.ts`.)
 */
export interface Backup {
  readonly app: 'lo-de-hoy';
  readonly version: 1;
  readonly exportedAt: string;
  readonly tasks: readonly Task[];
  readonly goals: readonly Goal[];
  readonly reviews: readonly Review[];
  readonly routine: readonly RoutineStep[];
}

export interface BackupContent {
  readonly tasks: readonly Task[];
  readonly goals: readonly Goal[];
  readonly reviews: readonly Review[];
  readonly routine: readonly RoutineStep[];
}

export function createBackup(content: BackupContent, exportedAt: string): Backup {
  return { app: 'lo-de-hoy', version: 1, exportedAt, ...content };
}

export function isBackup(raw: unknown): boolean {
  return typeof raw === 'object' && raw !== null && (raw as { app?: unknown }).app === 'lo-de-hoy';
}

function readList<T>(
  raw: unknown,
  decode: (item: unknown) => T | null,
): { items: T[]; invalid: number } {
  if (!Array.isArray(raw)) return { items: [], invalid: 0 };
  const items = raw.map(decode).filter((item): item is T => item !== null);
  return { items, invalid: raw.length - items.length };
}

/** Reads an export (untrusted): entries that do not validate are counted, not imported. */
export function readBackup(raw: unknown): BackupContent & { invalid: number } {
  const r = raw as Partial<Record<'tasks' | 'goals' | 'reviews' | 'routine', unknown>>;
  const tasks = readList(r.tasks, decodeTask);
  const goals = readList(r.goals, decodeGoal);
  const reviews = readList(r.reviews, decodeReview);
  const routine = readList(r.routine, decodeRoutineStep);
  return {
    tasks: tasks.items,
    goals: goals.items,
    reviews: reviews.items,
    routine: routine.items,
    invalid: tasks.invalid + goals.invalid + reviews.invalid + routine.invalid,
  };
}
