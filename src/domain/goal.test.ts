import { describe, expect, it } from 'vitest';
import type { LocalDate } from './date';
import {
  ACTIVE_GOAL_LIMIT,
  achieve,
  canAddGoal,
  createGoal,
  decodeGoal,
  freeColor,
  reachMilestone,
  reactivate,
  type GoalId,
} from './goal';

const day = '2026-12-20' as LocalDate;
const goal = createGoal({
  id: 'g1' as GoalId,
  title: ' Move out on my own ',
  targetYear: 2027,
  nextMilestone: 'Monthly budget ready',
  createdAt: '2026-12-13T10:00:00Z',
  color: 0,
});

describe('goals', () => {
  it('creates a goal with trimmed fields', () => {
    expect(goal).toMatchObject({ title: 'Move out on my own', targetYear: 2027, milestones: [] });
    expect(() => createGoal({ id: 'x' as GoalId, createdAt: '', color: 0 })).toThrow();
  });

  it('limits active goals and gives each a different colour', () => {
    const many = Array.from({ length: ACTIVE_GOAL_LIMIT }, (_, i) => ({
      ...goal,
      id: `g${String(i)}` as GoalId,
      color: i,
    }));
    expect(canAddGoal(many)).toBe(false);
    expect(freeColor(many)).toBe(3);
    expect(canAddGoal([...many.slice(1), achieve(goal, 'x', day)])).toBe(true);
  });

  it('records the milestone and asks for the next one', () => {
    const next = reachMilestone(goal, '2026-12-20T10:00:00Z', day);
    expect(next.milestones).toEqual([
      { title: 'Monthly budget ready', reachedAt: '2026-12-20T10:00:00Z', reachedOn: day },
    ]);
    expect(next.nextMilestone).toBe('');
    expect(() => reachMilestone(next, '', day)).toThrow();
  });

  it('achieves and reactivates', () => {
    const done = achieve(goal, '2026-12-20T10:00:00Z', day);
    expect(done.achievedOn).toBe(day);
    expect(achieve(done, 'later', day)).toBe(done);
    expect(reactivate(done).achievedAt).toBeNull();
  });

  it('decodes stored goals and rejects broken ones', () => {
    expect(decodeGoal(JSON.parse(JSON.stringify(goal)))).toEqual(goal);
    expect(decodeGoal({ id: 'g', title: '', createdAt: 'x' })).toBeNull();
    expect(decodeGoal({ ...goal, milestones: [{ title: 'ok' }], color: 9 })).toMatchObject({
      milestones: [],
      color: 1,
    });
  });
});
