import type { LocalDate } from '../domain/date';
import type { ProgressEvent } from '../domain/events';
import {
  achieve,
  canAddGoal,
  isActive,
  reachMilestone,
  reactivate,
  unreachMilestone,
  type Goal,
  type GoalFields,
  type GoalId,
} from '../domain/goal';
import { applyChanges, revert, type UndoStep } from './changes';

export interface GoalState {
  readonly goals: ReadonlyMap<GoalId, Goal>;
  readonly undo: UndoStep<GoalId, Goal> | null;
}

export type GoalAction =
  | { readonly type: 'add'; readonly goal: Goal }
  | { readonly type: 'update'; readonly id: GoalId; readonly changes: Partial<GoalFields> }
  | {
      readonly type: 'reachMilestone';
      readonly id: GoalId;
      readonly at: string;
      readonly day: LocalDate;
    }
  | { readonly type: 'unreachMilestone'; readonly id: GoalId; readonly reachedAt: string }
  | { readonly type: 'achieve'; readonly id: GoalId; readonly at: string; readonly day: LocalDate }
  | { readonly type: 'reactivate'; readonly id: GoalId }
  | { readonly type: 'remove'; readonly id: GoalId }
  /** Adds goals from an export; ids already present are left untouched. */
  | { readonly type: 'import'; readonly goals: readonly Goal[] }
  | { readonly type: 'undo' }
  | { readonly type: 'sync'; readonly goals: readonly Goal[] };

export const emptyGoals: GoalState = { goals: new Map(), undo: null };

const change = (
  state: GoalState,
  kind: GoalAction['type'],
  next: readonly (readonly [GoalId, Goal | null])[],
): GoalState => {
  const { items, undo } = applyChanges(state.goals, kind, next);
  return { goals: items, undo };
};

export function reduceGoals(state: GoalState, action: GoalAction): GoalState {
  switch (action.type) {
    case 'sync':
      return { goals: new Map(action.goals.map((g) => [g.id, g])), undo: state.undo };
    case 'undo':
      return state.undo ? { goals: revert(state.goals, state.undo), undo: null } : state;
    case 'add':
      if (!canAddGoal([...state.goals.values()])) return state;
      return change(state, 'add', [[action.goal.id, action.goal]]);
    case 'import': {
      const fresh = action.goals.filter((g) => !state.goals.has(g.id));
      return fresh.length
        ? change(
            state,
            'import',
            fresh.map((g) => [g.id, g] as const),
          )
        : state;
    }
  }
  const goal = state.goals.get(action.id);
  if (!goal) return state;
  switch (action.type) {
    case 'update': {
      const title = action.changes.title?.trim();
      if (title === '') return state;
      return change(state, 'update', [
        [goal.id, { ...goal, ...action.changes, ...(title ? { title } : {}) }],
      ]);
    }
    case 'reachMilestone':
      if (!goal.nextMilestone.trim()) return state;
      return change(state, 'reachMilestone', [
        [goal.id, reachMilestone(goal, action.at, action.day)],
      ]);
    case 'unreachMilestone': {
      const next = unreachMilestone(goal, action.reachedAt);
      return next === goal ? state : change(state, 'unreachMilestone', [[goal.id, next]]);
    }
    case 'achieve':
      return change(state, 'achieve', [[goal.id, achieve(goal, action.at, action.day)]]);
    case 'reactivate':
      if (!canAddGoal([...state.goals.values()])) return state;
      return change(state, 'reactivate', [[goal.id, reactivate(goal)]]);
    case 'remove':
      return change(state, 'remove', [[goal.id, null]]);
  }
}

const byCreation = (a: Goal, b: Goal) => a.createdAt.localeCompare(b.createdAt);

export function activeGoals(state: GoalState): Goal[] {
  return [...state.goals.values()].filter(isActive).sort(byCreation);
}

export function achievedGoals(state: GoalState): Goal[] {
  return [...state.goals.values()]
    .filter((g) => !isActive(g))
    .sort((a, b) => (b.achievedAt ?? '').localeCompare(a.achievedAt ?? ''));
}

/** Reached milestones and achieved goals as progress events (summaries and the review). */
export function goalEvents(state: GoalState): ProgressEvent[] {
  const events: ProgressEvent[] = [];
  for (const goal of state.goals.values()) {
    for (const m of goal.milestones) events.push({ kind: 'milestone-reached', day: m.reachedOn });
    if (goal.achievedOn) events.push({ kind: 'goal-achieved', day: goal.achievedOn });
  }
  return events;
}
