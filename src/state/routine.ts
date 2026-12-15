import { createRoutineStep, ROUTINE_LIMIT, sortRoutine, type RoutineStep } from '../domain/routine';

/** The weekly routine's steps, edited from the settings. */
export interface RoutineState {
  readonly steps: ReadonlyMap<string, RoutineStep>;
}

export type RoutineAction =
  | { readonly type: 'add'; readonly id: string; readonly title: string }
  | { readonly type: 'rename'; readonly id: string; readonly title: string }
  | { readonly type: 'remove'; readonly id: string }
  | { readonly type: 'move'; readonly id: string; readonly direction: -1 | 1 }
  /** Adds an imported routine, only where there is none yet. */
  | { readonly type: 'import'; readonly steps: readonly RoutineStep[] }
  | { readonly type: 'sync'; readonly steps: readonly RoutineStep[] };

export const emptyRoutine: RoutineState = { steps: new Map() };

const withSteps = (steps: readonly RoutineStep[]): RoutineState => ({
  steps: new Map(steps.map((s) => [s.id, s])),
});

export function routineList(state: RoutineState): RoutineStep[] {
  return sortRoutine(state.steps.values());
}

export function reduceRoutine(state: RoutineState, action: RoutineAction): RoutineState {
  const list = routineList(state);
  switch (action.type) {
    case 'sync':
      return withSteps(action.steps);
    case 'import':
      return list.length || !action.steps.length ? state : withSteps(action.steps);
    case 'add': {
      if (list.length >= ROUTINE_LIMIT || !action.title.trim()) return state;
      const order = (list.at(-1)?.order ?? 0) + 1;
      return withSteps([...list, createRoutineStep(action.id, action.title, order)]);
    }
    case 'rename': {
      const step = state.steps.get(action.id);
      const title = action.title.trim();
      if (!step || !title || title === step.title) return state;
      return withSteps(
        list.map((s) => (s.id === step.id ? createRoutineStep(s.id, title, s.order) : s)),
      );
    }
    case 'remove':
      return state.steps.has(action.id) ? withSteps(list.filter((s) => s.id !== action.id)) : state;
    case 'move': {
      const index = list.findIndex((s) => s.id === action.id);
      const other = list[index + action.direction];
      const step = list[index];
      if (!step || !other) return state;
      return withSteps(
        list.map((s) =>
          s === step ? { ...s, order: other.order } : s === other ? { ...s, order: step.order } : s,
        ),
      );
    }
  }
}
