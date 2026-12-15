import { describe, expect, it } from 'vitest';
import type { LocalDate } from '../domain/date';
import { createGoal, type GoalId } from '../domain/goal';
import { activeGoals, emptyGoals, goalEvents, reduceGoals, type GoalAction } from './goals';
import { emptyReviews, reduceReviews, reviewEvents } from './reviews';

const day = '2026-12-20' as LocalDate;
const make = (id: string, title = id) =>
  createGoal({ id: id as GoalId, title, createdAt: `2026-12-1${String(id.length)}`, color: 0 });
const run = (...actions: GoalAction[]) => actions.reduce(reduceGoals, emptyGoals);
const gid = (v: string) => v as GoalId;

describe('goals state', () => {
  it('adds up to three active goals', () => {
    const state = run(
      { type: 'add', goal: make('a') },
      { type: 'add', goal: make('b') },
      { type: 'add', goal: make('c') },
      { type: 'add', goal: make('d') },
    );
    expect(activeGoals(state).map((g) => g.id)).toEqual(['a', 'b', 'c']);
  });

  it('reaches milestones, achieves goals and turns both into progress', () => {
    const state = run(
      { type: 'add', goal: make('a') },
      { type: 'update', id: gid('a'), changes: { nextMilestone: 'Budget ready' } },
      { type: 'reachMilestone', id: gid('a'), at: 'x', day },
      { type: 'achieve', id: gid('a'), at: 'y', day },
    );
    expect(goalEvents(state)).toEqual([
      { kind: 'milestone-reached', day },
      { kind: 'goal-achieved', day },
    ]);
    expect(activeGoals(state)).toHaveLength(0);
  });

  it('takes back a reached milestone, which then stops counting as progress', () => {
    const state = run(
      { type: 'add', goal: make('a') },
      { type: 'update', id: gid('a'), changes: { nextMilestone: 'Budget ready' } },
      { type: 'reachMilestone', id: gid('a'), at: 'x', day },
      { type: 'unreachMilestone', id: gid('a'), reachedAt: 'x' },
    );
    expect(goalEvents(state)).toEqual([]);
    expect(state.goals.get(gid('a'))?.nextMilestone).toBe('Budget ready');
    expect(reduceGoals(state, { type: 'unreachMilestone', id: gid('a'), reachedAt: 'x' })).toBe(
      state,
    );
  });

  it('refuses a milestone that is empty and an empty title', () => {
    const state = run({ type: 'add', goal: make('a') });
    expect(reduceGoals(state, { type: 'reachMilestone', id: gid('a'), at: 'x', day })).toBe(state);
    expect(reduceGoals(state, { type: 'update', id: gid('a'), changes: { title: ' ' } })).toBe(
      state,
    );
  });

  it('undoes a delete', () => {
    const state = run({ type: 'add', goal: make('a') }, { type: 'remove', id: gid('a') });
    expect(reduceGoals(state, { type: 'undo' }).goals.has(gid('a'))).toBe(true);
  });
});

describe('reviews state', () => {
  it('records one review per week as its steps are ticked', () => {
    const week = '2026-12-14' as LocalDate;
    const tick = (step: string, on = true) =>
      ({ type: 'tick', week, step, on, at: 'x', day }) as const;
    const state = reduceReviews(emptyReviews, tick('mail'));
    expect(reduceReviews(state, tick('mail'))).toBe(state);
    expect(state.reviews.get(week)?.ticked).toEqual(['mail']);
    expect(reduceReviews(state, tick('mail', false)).reviews.get(week)?.ticked).toEqual([]);
    expect(reviewEvents(state)).toEqual([{ kind: 'weekly-review-done', day }]);
  });
});
