import type { LocalDate } from './date';

/**
 * Things the user did that count as progress. The game layer only ever sees these
 * events, never tasks or goals directly, so the game can evolve independently.
 */
export type ProgressEvent =
  | { readonly kind: 'task-completed'; readonly day: LocalDate; readonly forGoal: boolean }
  | { readonly kind: 'milestone-reached'; readonly day: LocalDate }
  | { readonly kind: 'goal-achieved'; readonly day: LocalDate }
  | { readonly kind: 'weekly-review-done'; readonly day: LocalDate };

export type ProgressKind = ProgressEvent['kind'];
