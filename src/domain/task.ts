import { addDays, daysBetween, isLocalDate, type LocalDate } from './date';
import { decodeRepeat, nextOccurrence, type Repeat } from './repeat';

/** How many tasks fit in "Today". Small on purpose: a short list gets done. */
export const TODAY_LIMIT = 3;

/** Days ahead that still count as "this week". */
export const WEEK_WINDOW_DAYS = 6;

export type TaskId = string & { readonly __brand: 'TaskId' };

export interface Task {
  readonly id: TaskId;
  readonly title: string;
  /** A tiny, concrete first action that makes starting easier. */
  readonly firstStep: string;
  readonly note: string;
  /** Hard date the task is due, if any. */
  readonly due: LocalDate | null;
  /** Optional time of day, "HH:MM" (24h). */
  readonly time: string | null;
  /** Day the user chose to do it, when picked for Today. */
  readonly plannedFor: LocalDate | null;
  /** Parked for later: hidden from the week until the user brings it back. */
  readonly someday: boolean;
  /** Last day the review asked about this waiting task and an answer was given. */
  readonly decidedOn: LocalDate | null;
  readonly goalId: string | null;
  /** Repeating tasks come back after completion; anchored to their due date. */
  readonly repeat: Repeat | null;
  /** Manual position inside its list: lower comes first. */
  readonly order: number;
  readonly createdAt: string;
  readonly completedAt: string | null;
  /** Local day of completion, so lists never depend on the clock or time zone. */
  readonly completedOn: LocalDate | null;
}

export type Bucket = 'overdue' | 'today' | 'week' | 'later';

export interface NewTask {
  readonly id: TaskId;
  readonly title: string;
  readonly createdAt: string;
  readonly due?: LocalDate | null;
  readonly time?: string | null;
  readonly goalId?: string | null;
  readonly repeat?: Repeat | null;
  readonly order?: number;
}

export function createTask(input: NewTask): Task {
  const title = input.title.trim();
  if (!title) throw new Error('A task needs a title');
  return {
    id: input.id,
    title,
    firstStep: '',
    note: '',
    due: input.due ?? null,
    time: input.time ?? null,
    plannedFor: null,
    someday: false,
    decidedOn: null,
    goalId: input.goalId ?? null,
    repeat: input.repeat ?? null,
    order: input.order ?? 0,
    createdAt: input.createdAt,
    completedAt: null,
    completedOn: null,
  };
}

export function isOpen(task: Task): boolean {
  return task.completedAt === null;
}

export function complete(task: Task, at: string, day: LocalDate): Task {
  return isOpen(task) ? { ...task, completedAt: at, completedOn: day } : task;
}

/**
 * The next copy of a repeating task once `task` is done on `day`: due on the first
 * occurrence after both its due date and that day. Null for tasks that do not repeat.
 */
export function nextRepetition(task: Task, id: TaskId, at: string, day: LocalDate): Task | null {
  if (!task.repeat) return null;
  const after = task.due !== null && task.due > day ? task.due : day;
  return {
    ...task,
    id,
    due: nextOccurrence(task.repeat, after),
    plannedFor: null,
    someday: false,
    decidedOn: null,
    createdAt: at,
    completedAt: null,
    completedOn: null,
  };
}

export function reopen(task: Task): Task {
  return { ...task, completedAt: null, completedOn: null };
}

/** Where an open task belongs on a given day. Picking an overdue task for today moves it to Today. */
export function bucketOf(task: Task, today: LocalDate): Bucket {
  if (task.plannedFor === today) return 'today';
  if (task.due !== null) {
    const days = daysBetween(today, task.due);
    if (days < 0) return 'overdue';
    if (days === 0) return 'today';
  }
  if (task.due !== null) return daysBetween(today, task.due) <= WEEK_WINDOW_DAYS ? 'week' : 'later';
  return task.someday ? 'later' : 'week';
}

/** Picks a task for Today, unless Today is already full. */
export function planForToday(task: Task, today: LocalDate, todayCount: number): Task {
  if (todayCount >= TODAY_LIMIT) throw new Error(`Today already has ${TODAY_LIMIT} tasks`);
  return { ...task, plannedFor: today, someday: false };
}

/**
 * Takes a task out of Today. A task that is due today (or earlier) would stay there
 * because of its date, so it moves to tomorrow instead.
 */
export function leaveToday(task: Task, today: LocalDate): Task {
  const postpone = task.due !== null && task.due <= today;
  return { ...task, plannedFor: null, ...(postpone ? { due: addDays(today, 1) } : {}) };
}

/** Lists a task can be dragged into. Overdue is not a target: it is a state, not a choice. */
export type DropTarget = 'today' | 'week' | 'later';

/**
 * What a task becomes when dropped into a list, or null if it cannot go there:
 * a task with a date shows up by itself near that date, so it cannot be parked in Later.
 */
export function moveTo(task: Task, target: DropTarget, today: LocalDate): Task | null {
  const from = bucketOf(task, today);
  if (from === target) return task;
  switch (target) {
    case 'today':
      return { ...task, plannedFor: today, someday: false };
    case 'week':
      return { ...leaveToday(task, today), someday: false };
    case 'later':
      return task.due === null ? { ...task, plannedFor: null, someday: true } : null;
  }
}

/** A position between two neighbours (either may be missing), for manual reordering. */
export function orderBetween(before: number | undefined, after: number | undefined): number {
  if (before === undefined && after === undefined) return 0;
  if (before === undefined) return (after ?? 0) - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}

const isString = (v: unknown): v is string => typeof v === 'string';
const isNullableString = (v: unknown): v is string | null => v === null || typeof v === 'string';
const isNullableDate = (v: unknown): v is LocalDate | null =>
  v === null || (isString(v) && isLocalDate(v));

/**
 * Validates data read from storage (untrusted) into a Task, or null if it is not one.
 * Missing optional fields get their defaults, so older records keep loading.
 */
export function decodeTask(raw: unknown): Task | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isString(r.id) || !isString(r.title) || !r.title.trim() || !isString(r.createdAt))
    return null;
  const due = r.due ?? null;
  const plannedFor = r.plannedFor ?? null;
  const completedOn = r.completedOn ?? null;
  if (!isNullableDate(due) || !isNullableDate(plannedFor) || !isNullableDate(completedOn))
    return null;
  const time = r.time ?? null;
  const goalId = r.goalId ?? null;
  const completedAt = r.completedAt ?? null;
  if (!isNullableString(time) || !isNullableString(goalId) || !isNullableString(completedAt))
    return null;
  return {
    id: r.id as TaskId,
    title: r.title,
    firstStep: isString(r.firstStep) ? r.firstStep : '',
    note: isString(r.note) ? r.note : '',
    due,
    time,
    plannedFor,
    someday: r.someday === true,
    decidedOn: isString(r.decidedOn) && isLocalDate(r.decidedOn) ? r.decidedOn : null,
    goalId,
    repeat: r.repeat === undefined || r.repeat === null ? null : decodeRepeat(r.repeat),
    order: typeof r.order === 'number' && Number.isFinite(r.order) ? r.order : 0,
    createdAt: r.createdAt,
    completedAt,
    completedOn,
  };
}
