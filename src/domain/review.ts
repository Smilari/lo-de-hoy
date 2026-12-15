import { addDays, isLocalDate, parseLocalDate, type LocalDate } from './date';

/** Weekdays as in Date#getDay: 0 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const DEFAULT_REVIEW_DAY: Weekday = 0;

/** The guided part every review has (look back, tidy up, one step per goal). */
export const GUIDED_STEP = 'guided';

/**
 * A week's review, one per week (the week's Monday is its id). It exists once any step
 * is ticked, which already counts as reviewing that week; `doneAt` is that first tick.
 */
export interface Review {
  readonly id: LocalDate;
  readonly doneAt: string;
  readonly doneOn: LocalDate;
  /** Ticked step ids: routine steps and `GUIDED_STEP`. */
  readonly ticked: readonly string[];
}

/** Steps of this week's review still to tick: the routine's, then the guided part. */
export function stepsLeft(review: Review | undefined, routine: readonly string[]): string[] {
  const ticked = new Set(review?.ticked ?? []);
  return [...routine, GUIDED_STEP].filter((id) => !ticked.has(id));
}

/** Weeks run Monday to Sunday; this is the Monday of `day`'s week. */
export function weekOf(day: LocalDate): LocalDate {
  const weekday = parseLocalDate(day).getDay();
  return addDays(day, -((weekday + 6) % 7));
}

/** Position in a Monday-first week: Monday 0 ... Sunday 6. */
const position = (weekday: number) => (weekday + 6) % 7;

/**
 * The review is offered from the chosen day until the week ends, and only if this
 * week's review is not done yet. A missed week simply passes: nothing piles up.
 */
export function isReviewDue(
  today: LocalDate,
  reviewDay: Weekday,
  thisWeek: Review | undefined,
  routine: readonly string[],
): boolean {
  if (stepsLeft(thisWeek, routine).length === 0) return false;
  return position(parseLocalDate(today).getDay()) >= position(reviewDay);
}

/** Ticks or unticks a step, starting the week's review on its first tick. */
export function tickStep(
  review: Review | undefined,
  week: LocalDate,
  step: string,
  on: boolean,
  at: string,
  day: LocalDate,
): Review {
  const base = review ?? { id: week, doneAt: at, doneOn: day, ticked: [] };
  const rest = base.ticked.filter((id) => id !== step);
  return { ...base, ticked: on ? [...rest, step] : rest };
}

export function isWeekday(value: unknown): value is Weekday {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6;
}

export function decodeReview(raw: unknown): Review | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !isLocalDate(r.id) || weekOf(r.id) !== r.id) return null;
  if (typeof r.doneAt !== 'string' || typeof r.doneOn !== 'string' || !isLocalDate(r.doneOn))
    return null;
  // Reviews saved before routines existed were the guided part, finished.
  const ticked = Array.isArray(r.ticked)
    ? r.ticked.filter((id): id is string => typeof id === 'string')
    : [GUIDED_STEP];
  return { id: r.id, doneAt: r.doneAt, doneOn: r.doneOn, ticked };
}
