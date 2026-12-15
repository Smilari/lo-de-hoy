import { addDays, isLocalDate, parseLocalDate, type LocalDate } from './date';

/** Weekdays as in Date#getDay: 0 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const DEFAULT_REVIEW_DAY: Weekday = 0;

/** A finished weekly review, one per week (the week's Monday is its id). */
export interface Review {
  readonly id: LocalDate;
  readonly doneAt: string;
  readonly doneOn: LocalDate;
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
  done: ReadonlySet<LocalDate>,
): boolean {
  if (done.has(weekOf(today))) return false;
  return position(parseLocalDate(today).getDay()) >= position(reviewDay);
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
  return { id: r.id, doneAt: r.doneAt, doneOn: r.doneOn };
}
