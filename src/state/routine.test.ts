import { describe, expect, it } from 'vitest';
import { ROUTINE_LIMIT } from '../domain/routine';
import { emptyRoutine, reduceRoutine, routineList, type RoutineAction } from './routine';

const run = (...actions: RoutineAction[]) => actions.reduce(reduceRoutine, emptyRoutine);
const titles = (actions: RoutineAction[]) => routineList(run(...actions)).map((s) => s.title);
const add = (id: string, title = id): RoutineAction => ({ type: 'add', id, title });

describe('routine state', () => {
  it('adds steps at the end, up to the limit', () => {
    expect(titles([add('a'), add('b')])).toEqual(['a', 'b']);
    const full = Array.from({ length: ROUTINE_LIMIT + 1 }, (_, i) => add(String(i)));
    expect(titles(full)).toHaveLength(ROUTINE_LIMIT);
    expect(titles([add('a', '  ')])).toEqual([]);
  });

  it('renames, moves and removes', () => {
    const base = [add('a'), add('b'), add('c')];
    expect(titles([...base, { type: 'rename', id: 'b', title: ' B ' }])).toEqual(['a', 'B', 'c']);
    expect(titles([...base, { type: 'move', id: 'c', direction: -1 }])).toEqual(['a', 'c', 'b']);
    expect(titles([...base, { type: 'move', id: 'a', direction: -1 }])).toEqual(['a', 'b', 'c']);
    expect(titles([...base, { type: 'remove', id: 'a' }])).toEqual(['b', 'c']);
  });

  it('imports a routine only where there is none', () => {
    const steps = [{ id: 'mail', title: 'Mail', order: 1 }];
    expect(titles([{ type: 'import', steps }])).toEqual(['Mail']);
    expect(titles([add('a'), { type: 'import', steps }])).toEqual(['a']);
  });
});
