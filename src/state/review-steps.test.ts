import { describe, expect, it } from 'vitest';
import type { LocalDate } from '../domain/date';
import { createGoal, reachMilestone, type GoalId } from '../domain/goal';
import { complete, createTask, type Task, type TaskId } from '../domain/task';
import { emptyGoals, reduceGoals } from './goals';
import { openStepsByGoal, tidyItems, weekSummary } from './review-steps';
import { emptyState, lists, reduce } from './tasks';

const today = '2026-12-13' as LocalDate; // Sunday; week starts 2026-12-07
const week = '2026-12-07' as LocalDate;
const make = (id: string, extra: Partial<Task> = {}): Task => ({
  ...createTask({ id: id as TaskId, title: id, createdAt: '2026-12-12T10:00:00Z' }),
  ...extra,
});

describe('review steps', () => {
  it('summarises what got done this week, milestones included', () => {
    const tasks = [
      complete(make('in'), '2026-12-09T10:00:00Z', '2026-12-09' as LocalDate),
      complete(make('before'), '2026-12-05T10:00:00Z', '2026-12-05' as LocalDate),
      make('open'),
    ].reduce((s, task) => reduce(s, { type: 'add', task }), emptyState);
    const goal = reachMilestone(
      createGoal({
        id: 'g' as GoalId,
        title: 'Move',
        nextMilestone: 'Budget',
        createdAt: 'x',
        color: 0,
      }),
      'y',
      '2026-12-10' as LocalDate,
    );
    const goals = reduceGoals(emptyGoals, { type: 'add', goal });
    const summary = weekSummary(tasks, goals, week);
    expect(summary.done.map((t) => t.id)).toEqual(['in']);
    expect(summary.milestones).toEqual([{ goal, title: 'Budget' }]);
  });

  it('lists overdue and long-waiting tasks to tidy', () => {
    const state = [
      make('late', { due: '2026-12-10' as LocalDate }),
      make('old', { createdAt: '2026-11-01T10:00:00Z' }),
      make('fresh'),
    ].reduce((s, task) => reduce(s, { type: 'add', task }), emptyState);
    expect(tidyItems(lists(state, today), today)).toEqual([
      { task: state.tasks.get('late' as TaskId), from: 'overdue', days: 3 },
      { task: state.tasks.get('old' as TaskId), from: 'week', days: 42 },
    ]);
  });

  it('asks about Later after a month, and again a month after each answer', () => {
    const parked = { someday: true, createdAt: '2026-06-01T10:00:00Z' };
    const state = [
      make('never asked', parked),
      make('asked last week', { ...parked, decidedOn: '2026-12-06' as LocalDate }),
      make('asked in October', { ...parked, decidedOn: '2026-10-10' as LocalDate }),
      make('new', { someday: true }),
    ].reduce((s, task) => reduce(s, { type: 'add', task }), emptyState);
    const items = tidyItems(lists(state, today), today);
    expect(items.map((x) => x.task.id)).toEqual(['never asked', 'asked in October']);
    expect(items[0]).toMatchObject({ from: 'later', days: 195 });
  });

  it('counts an overdue task finished today as done today', () => {
    const task = make('late', { due: '2026-12-10' as LocalDate });
    const state = reduce(emptyState, {
      type: 'add',
      task: complete(task, '2026-12-13T10:00:00Z', today),
    });
    expect(lists(state, today).doneToday).toHaveLength(1);
  });

  it('counts open steps per goal', () => {
    const state = [make('a', { goalId: 'g' }), make('b', { goalId: 'g' }), make('c')].reduce(
      (s, task) => reduce(s, { type: 'add', task }),
      emptyState,
    );
    expect(openStepsByGoal(lists(state, today)).get('g')).toBe(2);
  });
});
