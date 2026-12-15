import { addDays, daysBetween, isLocalDate, type LocalDate } from '../domain/date';
import type { Goal } from '../domain/goal';
import type { Task } from '../domain/task';
import type { GoalState } from './goals';
import type { Lists, TaskState } from './tasks';

export interface WeekSummary {
  readonly done: readonly Task[];
  readonly milestones: readonly { readonly goal: Goal; readonly title: string }[];
}

/** What got done in the week starting on `week` (a Monday). */
export function weekSummary(tasks: TaskState, goals: GoalState, week: LocalDate): WeekSummary {
  const end = addDays(week, 6);
  const inWeek = (day: LocalDate | null) => day !== null && day >= week && day <= end;
  const done = [...tasks.tasks.values()]
    .filter((t) => inWeek(t.completedOn))
    .sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? ''));
  const milestones = [...goals.goals.values()].flatMap((goal) =>
    goal.milestones.filter((m) => inWeek(m.reachedOn)).map((m) => ({ goal, title: m.title })),
  );
  return { done, milestones };
}

export type TidyReason =
  | { readonly kind: 'overdue'; readonly days: number }
  | { readonly kind: 'waiting'; readonly days: number };

export interface TidyItem {
  readonly task: Task;
  readonly reason: TidyReason;
}

/** Tasks in the week list this old are worth a second look. */
export const STALE_DAYS = 14;
const MAX_TIDY = 8;

/** Overdue tasks, then week tasks that have waited a long time: keep, park or let go. */
export function tidyItems(lists: Lists, today: LocalDate): TidyItem[] {
  const overdue = lists.overdue.map((task) => ({
    task,
    reason: { kind: 'overdue', days: task.due ? daysBetween(task.due, today) : 0 } as const,
  }));
  const stale = lists.week
    .filter((t) => t.due === null)
    .map((task) => {
      const created = task.createdAt.slice(0, 10);
      return { task, days: isLocalDate(created) ? daysBetween(created, today) : 0 };
    })
    .filter((x) => x.days >= STALE_DAYS)
    .sort((a, b) => b.days - a.days)
    .map(({ task, days }) => ({ task, reason: { kind: 'waiting', days } as const }));
  return [...overdue, ...stale].slice(0, MAX_TIDY);
}

/** Open steps already planned for each goal. */
export function openStepsByGoal(lists: Lists): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const t of [...lists.overdue, ...lists.today, ...lists.week, ...lists.later]) {
    if (t.goalId) counts.set(t.goalId, (counts.get(t.goalId) ?? 0) + 1);
  }
  return counts;
}
