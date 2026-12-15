import type { Goal } from '../../domain/goal';
import type { Review } from '../../domain/review';
import type { RoutineStep } from '../../domain/routine';
import type { Task } from '../../domain/task';
import { emptyGoals, reduceGoals, type GoalAction, type GoalState } from '../../state/goals';
import {
  emptyReviews,
  reduceReviews,
  type ReviewAction,
  type ReviewState,
} from '../../state/reviews';
import {
  emptyRoutine,
  reduceRoutine,
  type RoutineAction,
  type RoutineState,
} from '../../state/routine';
import { emptyState, reduce, type TaskAction, type TaskState } from '../../state/tasks';
import type { StoreSpec } from './useSyncedStore';

/** The stored collections, each mapped onto its reducer (module constants: stable). */
export const taskSpec: StoreSpec<TaskState, TaskAction, Task> = {
  empty: emptyState,
  reduce,
  items: (s) => s.tasks,
  sync: (tasks) => ({ type: 'sync', tasks }),
};

export const goalSpec: StoreSpec<GoalState, GoalAction, Goal> = {
  empty: emptyGoals,
  reduce: reduceGoals,
  items: (s) => s.goals,
  sync: (goals) => ({ type: 'sync', goals }),
};

export const reviewSpec: StoreSpec<ReviewState, ReviewAction, Review> = {
  empty: emptyReviews,
  reduce: reduceReviews,
  items: (s) => s.reviews,
  sync: (reviews) => ({ type: 'sync', reviews }),
};

export const routineSpec: StoreSpec<RoutineState, RoutineAction, RoutineStep> = {
  empty: emptyRoutine,
  reduce: reduceRoutine,
  items: (s) => s.steps,
  sync: (steps) => ({ type: 'sync', steps }),
};
