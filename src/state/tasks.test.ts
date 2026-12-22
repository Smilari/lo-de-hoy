import { describe, expect, it } from 'vitest';
import type { LocalDate } from '../domain/date';
import { createTask, TODAY_LIMIT, type Task, type TaskId } from '../domain/task';
import {
  canPlanToday,
  diff,
  doneByDay,
  searchDone,
  edgeOrder,
  emptyState,
  lists,
  moveOrder,
  newTasks,
  progressEvents,
  reduce,
  type TaskAction,
  type TaskState,
} from './tasks';

const today = '2026-12-13' as LocalDate;
const make = (id: string, extra: Partial<Task> = {}): Task => ({
  ...createTask({
    id: id as TaskId,
    title: `Task ${id}`,
    createdAt: `2026-12-0${id.length}T10:00:00Z`,
  }),
  ...extra,
});
const id = (value: string) => value as TaskId;
const run = (state: TaskState, ...actions: TaskAction[]) => actions.reduce(reduce, state);
const seeded = run(
  emptyState,
  { type: 'add', task: make('a') },
  { type: 'add', task: make('b', { order: -1 }) },
);

describe('reduce', () => {
  it('adds, completes and reopens', () => {
    const done = run(seeded, {
      type: 'complete',
      id: id('a'),
      at: '2026-12-13T12:00:00Z',
      day: today,
      nextId: id('n'),
    });
    expect(done.tasks.get(id('a'))?.completedOn).toBe(today);
    expect(run(done, { type: 'reopen', id: id('a') }).tasks.get(id('a'))?.completedOn).toBeNull();
  });

  it('undoes only the last action, including deletes', () => {
    const removed = run(seeded, { type: 'remove', id: id('a') });
    expect(removed.tasks.has(id('a'))).toBe(false);
    const restored = run(removed, { type: 'undo' });
    expect(restored.tasks.get(id('a'))).toEqual(seeded.tasks.get(id('a')));
    expect(restored.undo).toBeNull();
    expect(run(restored, { type: 'undo' })).toBe(restored);
  });

  it('undoes an add by removing the task', () => {
    const added = run(emptyState, { type: 'add', task: make('x') });
    expect(run(added, { type: 'undo' }).tasks.size).toBe(0);
  });

  it('edits fields and refuses an empty title', () => {
    const edited = run(seeded, {
      type: 'update',
      id: id('a'),
      changes: { title: '  New title ', firstStep: 'Open it' },
    });
    expect(edited.tasks.get(id('a'))).toMatchObject({ title: 'New title', firstStep: 'Open it' });
    expect(run(seeded, { type: 'update', id: id('a'), changes: { title: '  ' } })).toBe(seeded);
  });

  it('plans for Today up to the limit', () => {
    let state = emptyState;
    for (let i = 0; i <= TODAY_LIMIT; i++) state = run(state, { type: 'add', task: make(`t${i}`) });
    for (let i = 0; i <= TODAY_LIMIT; i++)
      state = run(state, { type: 'planToday', id: id(`t${i}`), today });
    expect(lists(state, today).today).toHaveLength(TODAY_LIMIT);
    expect(canPlanToday(state, today)).toBe(false);
  });

  it('syncs from storage without losing the pending undo', () => {
    const removed = run(seeded, { type: 'remove', id: id('a') });
    const synced = run(removed, { type: 'sync', tasks: [make('b', { order: -1 })] });
    expect(synced.undo).toBe(removed.undo);
    expect(run(synced, { type: 'undo' }).tasks.has(id('a'))).toBe(true);
  });

  it('brings a repeating task back on its next occurrence, undoably', () => {
    const repeat = { unit: 'week', every: 1, start: '2026-12-11' } as const;
    const weekly = make('w', {
      due: '2026-12-11' as LocalDate,
      repeat: { ...repeat, start: repeat.start as LocalDate },
    });
    const start = run(emptyState, { type: 'add', task: weekly });
    const done = run(start, {
      type: 'complete',
      id: id('w'),
      at: '2026-12-13T12:00:00Z',
      day: today,
      nextId: id('w2'),
    });
    expect(done.tasks.get(id('w'))?.repeat).toBeNull();
    const next = done.tasks.get(id('w2'));
    expect(next?.due).toBe('2026-12-18');
    expect(next?.completedAt).toBeNull();
    expect(next?.repeat).toEqual(weekly.repeat);
    expect(run(done, { type: 'undo' }).tasks).toEqual(start.tasks);
  });

  it('refuses a repeat without a due date to anchor it', () => {
    const changes = { repeat: { unit: 'day', every: 1, start: today } } as const;
    expect(run(seeded, { type: 'update', id: id('a'), changes })).toBe(seeded);
  });

  it('imports only tasks it does not have yet, as one undoable step', () => {
    const incoming = [make('a', { title: 'changed' }), make('c'), make('c'), make('d')];
    expect(newTasks(seeded, incoming).map((t) => t.id)).toEqual(['c', 'd']);
    const imported = run(seeded, { type: 'import', tasks: incoming });
    expect(imported.tasks.get(id('a'))?.title).toBe('Task a');
    expect(imported.tasks.size).toBe(4);
    expect(run(imported, { type: 'undo' }).tasks.size).toBe(2);
    expect(run(imported, { type: 'import', tasks: incoming })).toBe(imported);
  });

  it('moves a task into another list at a position, refusing when Today is full', () => {
    const moved = run(seeded, { type: 'move', id: id('a'), to: 'today', order: 7, today });
    expect(lists(moved, today).today.map((t) => [t.id, t.order])).toEqual([['a', 7]]);
    const full = run(
      emptyState,
      ...['x', 'y', 'z', 'w'].map((n) => ({
        type: 'add' as const,
        task: make(n, { plannedFor: n === 'w' ? null : today }),
      })),
    );
    expect(run(full, { type: 'move', id: id('w'), to: 'today', order: 0, today })).toBe(full);
    const dated = run(emptyState, {
      type: 'add',
      task: make('d', { due: '2026-12-15' as LocalDate }),
    });
    expect(run(dated, { type: 'move', id: id('d'), to: 'later', order: 0, today })).toBe(dated);
  });

  it('ignores actions on unknown tasks', () => {
    expect(run(seeded, { type: 'remove', id: id('nope') })).toBe(seeded);
  });
});

describe('lists', () => {
  it('sorts by manual order and keeps completed Today tasks', () => {
    let state = run(seeded, { type: 'planToday', id: id('a'), today });
    state = run(state, {
      type: 'complete',
      id: id('a'),
      at: '2026-12-13T12:00:00Z',
      day: today,
      nextId: id('n'),
    });
    const view = lists(state, today);
    expect(view.week.map((t) => t.id)).toEqual(['b']);
    expect(view.doneToday.map((t) => t.id)).toEqual(['a']);
    expect(view.today).toHaveLength(0);
  });

  it('computes the order that moves a task to a new position', () => {
    const list = [make('a', { order: 1 }), make('b', { order: 2 }), make('c', { order: 3 })];
    expect(moveOrder(list, id('a'), 2)).toBe(4);
    expect(moveOrder(list, id('c'), 0)).toBe(0);
    expect(moveOrder(list, id('a'), 1)).toBe(2.5);
    expect(moveOrder(list, id('b'), 1)).toBeNull();
    expect(moveOrder(list, id('zz'), 0)).toBeNull();
  });

  it('computes top and bottom positions', () => {
    const week = lists(seeded, today).week;
    expect(edgeOrder(week, 'top')).toBeLessThan(week[0]?.order ?? 0);
    expect(edgeOrder(week, 'bottom')).toBeGreaterThan(week.at(-1)?.order ?? 0);
  });
});

describe('diff and progress', () => {
  it('reports what storage must write and delete', () => {
    const next = run(seeded, { type: 'remove', id: id('a') }, { type: 'add', task: make('c') });
    const changes = diff(seeded, next);
    expect(changes.put.map((t) => t.id)).toEqual(['c']);
    expect(changes.remove).toEqual(['a']);
  });

  it('turns completions into progress events', () => {
    const done = run(seeded, {
      type: 'complete',
      id: id('b'),
      at: '2026-12-13T12:00:00Z',
      day: today,
      nextId: id('n'),
    });
    expect(progressEvents(done)).toEqual([{ kind: 'task-completed', day: today, forGoal: false }]);
  });
});

describe('done tasks', () => {
  it('groups completed tasks by day, newest first, and finds them by their words', () => {
    const complete = (taskId: string, at: string) =>
      ({
        type: 'complete',
        id: id(taskId),
        at,
        day: at.slice(0, 10) as LocalDate,
        nextId: id(`next-${taskId}`),
      }) as const;
    const state = run(
      seeded,
      { type: 'add', task: make('ccc') },
      complete('a', '2026-12-12T09:00:00Z'),
      complete('b', '2026-12-13T08:00:00Z'),
      complete('ccc', '2026-12-13T18:00:00Z'),
    );
    expect([...doneByDay(state)].map(([day, tasks]) => [day, tasks.map((t) => t.id)])).toEqual([
      ['2026-12-13', ['ccc', 'b']],
      ['2026-12-12', ['a']],
    ]);
    expect(doneByDay(seeded).size).toBe(0);

    const days = new Map([
      ['2026-12-13' as LocalDate, [{ ...make('x'), title: 'Análisis de sangre' }]],
      ['2026-12-01' as LocalDate, [{ ...make('y'), title: 'Sangre', note: 'otro analisis' }]],
    ]);
    expect(searchDone(days, 'SANGRE analisis').map((d) => d.day)).toHaveLength(2);
    expect(searchDone(days, 'sangre', 1)).toHaveLength(1);
    expect(searchDone(days, 'piano')).toEqual([]);
    expect(searchDone(days, '  ')).toEqual([]);
  });
});
