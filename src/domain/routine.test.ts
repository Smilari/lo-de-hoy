import { describe, expect, it } from 'vitest';
import { createRoutineStep, decodeRoutineStep, sortRoutine } from './routine';

describe('routine', () => {
  it('trims titles and refuses empty ones', () => {
    expect(createRoutineStep('a', '  Empty the inbox ', 1)).toEqual({
      id: 'a',
      title: 'Empty the inbox',
      order: 1,
    });
    expect(() => createRoutineStep('a', '  ', 1)).toThrow();
  });

  it('sorts by order', () => {
    const steps = [createRoutineStep('b', 'B', 2), createRoutineStep('a', 'A', 1)];
    expect(sortRoutine(steps).map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('decodes stored steps', () => {
    expect(decodeRoutineStep({ id: 'x', title: 'Tidy up' })).toEqual({
      id: 'x',
      title: 'Tidy up',
      order: 0,
    });
    expect(decodeRoutineStep({ id: 'x', title: ' ' })).toBeNull();
    expect(decodeRoutineStep(null)).toBeNull();
  });
});
