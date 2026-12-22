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

export interface TidyItem {
  readonly task: Task;
  /** Where the task is stuck: past its date, in the week list or in Later. */
  readonly from: 'overdue' | 'week' | 'later';
  /** Days overdue, or days since it was written down. */
  readonly days: number;
}

/** Days before the review asks about a waiting task, and before it asks again. */
export const STALE_DAYS = { week: 14, later: 30 } as const;
/** Few enough to decide in a couple of minutes; the rest wait for the next review. */
export const MAX_TIDY = 8;

function waiting(tasks: readonly Task[], from: 'week' | 'later', today: LocalDate): TidyItem[] {
  return tasks
    .filter((t) => t.due === null)
    .map((task) => {
      const created = task.createdAt.slice(0, 10);
      const days = isLocalDate(created) ? daysBetween(created, today) : 0;
      return { task, from, days };
    })
    .filter(({ task, days }) => {
      const since = task.decidedOn ? daysBetween(task.decidedOn, today) : days;
      return since >= STALE_DAYS[from];
    })
    .sort((a, b) => b.days - a.days);
}

/** What needs a decision: overdue tasks, then what has waited long in the week and in Later. */
export function tidyItems(lists: Lists, today: LocalDate): TidyItem[] {
  const overdue = lists.overdue.map((task) => ({
    task,
    from: 'overdue' as const,
    days: task.due ? daysBetween(task.due, today) : 0,
  }));
  return [
    ...overdue,
    ...waiting(lists.week, 'week', today),
    ...waiting(lists.later, 'later', today),
  ].slice(0, MAX_TIDY);
}

/** Open steps already planned for each goal. */
export function openStepsByGoal(lists: Lists): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const t of [...lists.overdue, ...lists.today, ...lists.week, ...lists.later]) {
    if (t.goalId) counts.set(t.goalId, (counts.get(t.goalId) ?? 0) + 1);
  }
  return counts;
}
