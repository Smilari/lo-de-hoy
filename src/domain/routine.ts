/**
 * The person's own weekly routine (empty the inbox, tidy the flat, check finances…):
 * steps they tick during the weekly review, next to the guided part that every review
 * has. Names are free text, so they are data, not translated strings.
 */
export interface RoutineStep {
  readonly id: string;
  readonly title: string;
  /** Position in the list; lower comes first. */
  readonly order: number;
}

export const ROUTINE_LIMIT = 8;
export const ROUTINE_TITLE_MAX = 60;

export function createRoutineStep(id: string, title: string, order: number): RoutineStep {
  const clean = title.trim().slice(0, ROUTINE_TITLE_MAX);
  if (!clean) throw new Error('A routine step needs a title');
  return { id, title: clean, order };
}

export function sortRoutine(steps: Iterable<RoutineStep>): RoutineStep[] {
  return [...steps].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export function decodeRoutineStep(raw: unknown): RoutineStep | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id || typeof r.title !== 'string') return null;
  const title = r.title.trim().slice(0, ROUTINE_TITLE_MAX);
  if (!title) return null;
  const order = typeof r.order === 'number' && Number.isFinite(r.order) ? r.order : 0;
  return { id: r.id, title, order };
}
