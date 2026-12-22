import type { LocalDate } from '../domain/date';
import { applyChanges, diffItems, revert, type UndoStep } from './changes';
import type { ProgressEvent } from '../domain/events';
import {
  bucketOf,
  complete,
  isOpen,
  leaveToday,
  moveTo,
  nextRepetition,
  orderBetween,
  reopen,
  TODAY_LIMIT,
  type Bucket,
  type DropTarget,
  type Task,
  type TaskId,
} from '../domain/task';

/** The last action that can be undone: the previous version of every task it touched. */
export type UndoEntry = UndoStep<TaskId, Task>;

export interface TaskState {
  readonly tasks: ReadonlyMap<TaskId, Task>;
  readonly undo: UndoEntry | null;
}

export type EditableFields = Pick<
  Task,
  | 'title'
  | 'firstStep'
  | 'note'
  | 'due'
  | 'time'
  | 'plannedFor'
  | 'someday'
  | 'decidedOn'
  | 'goalId'
  | 'repeat'
>;

export type TaskAction =
  | { readonly type: 'add'; readonly task: Task }
  | {
      readonly type: 'complete';
      readonly id: TaskId;
      readonly at: string;
      readonly day: LocalDate;
      /** Id for the next copy, used only if the task repeats. */
      readonly nextId: TaskId;
    }
  | { readonly type: 'reopen'; readonly id: TaskId }
  | { readonly type: 'update'; readonly id: TaskId; readonly changes: Partial<EditableFields> }
  | { readonly type: 'remove'; readonly id: TaskId }
  | { readonly type: 'planToday'; readonly id: TaskId; readonly today: LocalDate }
  | { readonly type: 'unplan'; readonly id: TaskId; readonly today: LocalDate }
  | { readonly type: 'reorder'; readonly id: TaskId; readonly order: number }
  /** Drag into another list, at a position. Refused if Today is full or the move is not allowed. */
  | {
      readonly type: 'move';
      readonly id: TaskId;
      readonly to: DropTarget;
      readonly order: number;
      readonly today: LocalDate;
    }
  /** Adds tasks from a backup or another app; ids already present are left untouched. */
  | { readonly type: 'import'; readonly tasks: readonly Task[] }
  | { readonly type: 'undo' }
  /** Replaces everything with what storage holds; not undoable. */
  | { readonly type: 'load'; readonly tasks: readonly Task[] }
  /** Like load, for live updates from storage: keeps the pending undo. */
  | { readonly type: 'sync'; readonly tasks: readonly Task[] };

export const emptyState: TaskState = { tasks: new Map(), undo: null };

function withChanges(
  state: TaskState,
  kind: TaskAction['type'],
  next: readonly (readonly [TaskId, Task | null])[],
): TaskState {
  const { items, undo } = applyChanges(state.tasks, kind, next);
  return { tasks: items, undo };
}

/** The tasks of `incoming` whose ids are not in the state yet (importing twice adds nothing). */
export function newTasks(state: TaskState, incoming: readonly Task[]): Task[] {
  const seen = new Set<TaskId>();
  return incoming.filter((t) => {
    if (state.tasks.has(t.id) || seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });
}

/** Open tasks planned for or due on `today`, completed ones excluded. */
export function openTodayCount(state: TaskState, today: LocalDate): number {
  let count = 0;
  for (const task of state.tasks.values())
    if (isOpen(task) && bucketOf(task, today) === 'today') count++;
  return count;
}

export function canPlanToday(state: TaskState, today: LocalDate): boolean {
  return openTodayCount(state, today) < TODAY_LIMIT;
}

export function reduce(state: TaskState, action: TaskAction): TaskState {
  if (action.type === 'load' || action.type === 'sync') {
    const tasks = new Map(action.tasks.map((t) => [t.id, t]));
    return { tasks, undo: action.type === 'sync' ? state.undo : null };
  }
  if (action.type === 'undo') {
    if (!state.undo) return state;
    return { tasks: revert(state.tasks, state.undo), undo: null };
  }
  if (action.type === 'add') return withChanges(state, 'add', [[action.task.id, action.task]]);
  if (action.type === 'import') {
    const fresh = newTasks(state, action.tasks);
    return fresh.length
      ? withChanges(
          state,
          'import',
          fresh.map((t) => [t.id, t] as const),
        )
      : state;
  }

  const task = state.tasks.get(action.id);
  if (!task) return state;
  switch (action.type) {
    case 'complete': {
      if (!isOpen(task)) return state;
      const next = nextRepetition(task, action.nextId, action.at, action.day);
      // The done copy stops repeating, so reopening it later never spawns a duplicate.
      const done = { ...complete(task, action.at, action.day), repeat: null };
      return withChanges(
        state,
        'complete',
        next
          ? [
              [task.id, done],
              [next.id, next],
            ]
          : [[task.id, done]],
      );
    }
    case 'reopen':
      return withChanges(state, 'reopen', [[task.id, reopen(task)]]);
    case 'update': {
      const title = action.changes.title?.trim();
      if (title === '') return state;
      const updated: Task = { ...task, ...action.changes, ...(title ? { title } : {}) };
      // A repeat needs a due date to anchor to.
      if (updated.repeat && updated.due === null) return state;
      return withChanges(state, 'update', [[task.id, updated]]);
    }
    case 'remove':
      return withChanges(state, 'remove', [[task.id, null]]);
    case 'planToday':
      if (!canPlanToday(state, action.today)) return state;
      return withChanges(state, 'planToday', [
        [task.id, { ...task, plannedFor: action.today, someday: false }],
      ]);
    case 'unplan':
      return withChanges(state, 'unplan', [[task.id, leaveToday(task, action.today)]]);
    case 'move': {
      const entering = action.to === 'today' && bucketOf(task, action.today) !== 'today';
      if (entering && !canPlanToday(state, action.today)) return state;
      const moved = moveTo(task, action.to, action.today);
      if (!moved) return state;
      return withChanges(state, 'move', [[task.id, { ...moved, order: action.order }]]);
    }
    case 'reorder':
      return withChanges(state, 'reorder', [[task.id, { ...task, order: action.order }]]);
  }
}

export interface Lists {
  readonly overdue: readonly Task[];
  readonly today: readonly Task[];
  /** Tasks completed today that belonged to Today; shown crossed out. */
  readonly doneToday: readonly Task[];
  readonly week: readonly Task[];
  readonly later: readonly Task[];
}

const byOrder = (a: Task, b: Task) => a.order - b.order || a.createdAt.localeCompare(b.createdAt);

export function lists(state: TaskState, today: LocalDate): Lists {
  const groups: Record<Bucket, Task[]> = { overdue: [], today: [], week: [], later: [] };
  const doneToday: Task[] = [];
  for (const task of state.tasks.values()) {
    if (isOpen(task)) groups[bucketOf(task, today)].push(task);
    else if (
      task.completedOn === today &&
      // Overdue tasks sit in the Today panel too, so finishing one counts there.
      (task.plannedFor === today || (task.due !== null && task.due <= today))
    )
      doneToday.push(task);
  }
  return {
    overdue: groups.overdue.sort(byOrder),
    today: groups.today.sort(byOrder),
    doneToday: doneToday.sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? '')),
    week: groups.week.sort(byOrder),
    later: groups.later.sort(byOrder),
  };
}

export interface DoneDay {
  readonly day: LocalDate;
  readonly tasks: readonly Task[];
}

/** Every completed task by the day it was done, newest first in both. */
export function doneByDay(state: TaskState): ReadonlyMap<LocalDate, readonly Task[]> {
  const done = [...state.tasks.values()]
    .filter((t) => t.completedAt !== null && t.completedOn !== null)
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const days = new Map<LocalDate, Task[]>();
  for (const task of done) {
    if (task.completedOn === null) continue;
    const list = days.get(task.completedOn);
    if (list) list.push(task);
    else days.set(task.completedOn, [task]);
  }
  return days;
}

/** How many tasks a search in the history shows. */
export const SEARCH_LIMIT = 30;

/** Lower case and without accents, so "analisis" finds "Análisis". */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Completed tasks whose title or note has every word of the query, by day. */
export function searchDone(
  days: ReadonlyMap<LocalDate, readonly Task[]>,
  query: string,
  limit = SEARCH_LIMIT,
): DoneDay[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const found: DoneDay[] = [];
  let left = limit;
  for (const [day, tasks] of days) {
    const hits = tasks
      .filter((t) => {
        const text = plain(`${t.title} ${t.note}`);
        return words.every((w) => text.includes(w));
      })
      .slice(0, left);
    if (hits.length) found.push({ day, tasks: hits });
    left -= hits.length;
    if (left <= 0) break;
  }
  return found;
}

/** Order value that puts a task at the top or bottom of a list. */
export function edgeOrder(list: readonly Task[], edge: 'top' | 'bottom'): number {
  return edge === 'top'
    ? orderBetween(undefined, list[0]?.order)
    : orderBetween(list.at(-1)?.order, undefined);
}

/**
 * Order value that moves task `id` to position `to` of `list` (counted without the
 * task itself), or null if nothing would change.
 */
export function moveOrder(list: readonly Task[], id: TaskId, to: number): number | null {
  const from = list.findIndex((t) => t.id === id);
  if (from === -1) return null;
  const rest = list.filter((t) => t.id !== id);
  const target = Math.max(0, Math.min(to, rest.length));
  if (target === from) return null;
  return orderBetween(rest[target - 1]?.order, rest[target]?.order);
}

/** Tasks that differ between two states: what storage needs to write or delete. */
export function diff(prev: TaskState, next: TaskState): { put: Task[]; remove: TaskId[] } {
  return diffItems(prev.tasks, next.tasks);
}

/** Completed tasks as progress events (summaries and the review). */
export function progressEvents(state: TaskState): ProgressEvent[] {
  const events: ProgressEvent[] = [];
  for (const task of state.tasks.values()) {
    if (task.completedOn)
      events.push({ kind: 'task-completed', day: task.completedOn, forGoal: task.goalId !== null });
  }
  return events;
}
