import { daysBetween, isLocalDate, type LocalDate } from '../domain/date';
import type { Task, TaskId } from '../domain/task';
import type { Lists } from './tasks';

export type SuggestionReason =
  | { readonly kind: 'overdue'; readonly days: number }
  | { readonly kind: 'dueSoon'; readonly due: LocalDate }
  | { readonly kind: 'firstStep' }
  | { readonly kind: 'waiting'; readonly days: number }
  | { readonly kind: 'next' };

export interface Suggestion {
  readonly task: Task;
  readonly reason: SuggestionReason;
}

/** Days ahead that count as "due soon". */
const SOON_DAYS = 2;
/**
 * A task this old in the week list is worth a nudge. Only tasks with no date and no
 * repetition: the others have their own rhythm, and their creation day says nothing.
 */
const WAITING_DAYS = 7;

function waitingDays(task: Task, today: LocalDate): number {
  const created = task.createdAt.slice(0, 10);
  return isLocalDate(created) ? daysBetween(created, today) : 0;
}

/**
 * One task worth adding to Today, with the reason it was picked, in this order:
 * overdue, due soon, has a first step, waiting a long time, next in the week.
 * `skip` holds tasks the user passed on ("another"). Null when nothing fits.
 */
export function suggestForToday(
  lists: Lists,
  today: LocalDate,
  skip: ReadonlySet<TaskId> = new Set(),
): Suggestion | null {
  const ok = (t: Task) => !skip.has(t.id);
  const overdue = lists.overdue.find(ok);
  if (overdue?.due)
    return { task: overdue, reason: { kind: 'overdue', days: daysBetween(overdue.due, today) } };

  const week = lists.week.filter(ok);
  const soon = week
    .filter((t) => t.due !== null && daysBetween(today, t.due) <= SOON_DAYS)
    .sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''))[0];
  if (soon?.due) return { task: soon, reason: { kind: 'dueSoon', due: soon.due } };

  const withStep = week.find((t) => t.firstStep !== '');
  if (withStep) return { task: withStep, reason: { kind: 'firstStep' } };

  const oldest = week
    .filter((t) => t.due === null && t.repeat === null)
    .map((task) => ({ task, days: waitingDays(task, today) }))
    .filter((x) => x.days >= WAITING_DAYS)
    .sort((a, b) => b.days - a.days)[0];
  if (oldest) return { task: oldest.task, reason: { kind: 'waiting', days: oldest.days } };

  const next = week[0];
  return next ? { task: next, reason: { kind: 'next' } } : null;
}
