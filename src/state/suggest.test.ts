import { describe, expect, it } from 'vitest';
import type { LocalDate } from '../domain/date';
import { createTask, type Task, type TaskId } from '../domain/task';
import { suggestForToday } from './suggest';
import type { Lists } from './tasks';

const today = '2026-12-13' as LocalDate;
const make = (id: string, extra: Partial<Task> = {}): Task => ({
  ...createTask({ id: id as TaskId, title: id, createdAt: '2026-12-12T10:00:00Z' }),
  ...extra,
});
const lists = (parts: Partial<Lists>): Lists => ({
  overdue: [],
  today: [],
  doneToday: [],
  week: [],
  later: [],
  ...parts,
});

describe('suggestForToday', () => {
  it('prefers overdue tasks, saying by how much', () => {
    const view = lists({
      overdue: [make('late', { due: '2026-12-10' as LocalDate })],
      week: [make('w')],
    });
    expect(suggestForToday(view, today)).toMatchObject({
      task: { id: 'late' },
      reason: { kind: 'overdue', days: 3 },
    });
  });

  it('then the task due soonest, then one with a first step', () => {
    const week = [
      make('plain'),
      make('step', { firstStep: 'Open the file' }),
      make('fri', { due: '2026-12-15' as LocalDate }),
      make('mon', { due: '2026-12-14' as LocalDate }),
    ];
    expect(suggestForToday(lists({ week }), today)?.task.id).toBe('mon');
    const noDates = week.slice(0, 2);
    expect(suggestForToday(lists({ week: noDates }), today)?.reason.kind).toBe('firstStep');
  });

  it('nudges long-waiting tasks, else offers the next in the week', () => {
    const old = make('old', { createdAt: '2026-11-20T10:00:00Z' });
    expect(suggestForToday(lists({ week: [make('new'), old] }), today)).toMatchObject({
      task: { id: 'old' },
      reason: { kind: 'waiting', days: 23 },
    });
    expect(suggestForToday(lists({ week: [make('a'), make('b')] }), today)).toMatchObject({
      task: { id: 'a' },
      reason: { kind: 'next' },
    });
  });

  it('does not call dated or repeating tasks "waiting"', () => {
    const monthly = make('monthly', {
      createdAt: '2025-12-27T10:00:00Z',
      due: '2026-12-20' as LocalDate,
      repeat: { unit: 'month', every: 1, start: '2025-12-20' as LocalDate },
    });
    expect(suggestForToday(lists({ week: [monthly] }), today)?.reason.kind).toBe('next');
  });

  it('skips tasks the user passed on and returns null when none are left', () => {
    const view = lists({ week: [make('a'), make('b')] });
    expect(suggestForToday(view, today, new Set(['a' as TaskId]))?.task.id).toBe('b');
    expect(suggestForToday(view, today, new Set(['a', 'b'] as TaskId[]))).toBeNull();
  });
});
