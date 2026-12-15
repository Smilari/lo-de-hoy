import { describe, expect, it } from 'vitest';
import { dropIndex, shiftFor } from './dragMath';

describe('dropIndex', () => {
  const middles = [25, 75, 125, 175];

  it('stays put while the row has not passed a neighbour', () => {
    expect(dropIndex(middles, 1, 80)).toBe(1);
  });

  it('counts the rows whose middle is above the dragged row', () => {
    expect(dropIndex(middles, 0, 130)).toBe(2);
    expect(dropIndex(middles, 3, 10)).toBe(0);
    expect(dropIndex(middles, -1, 100)).toBe(2);
  });
});

describe('shiftFor', () => {
  it('opens a gap where the row will land', () => {
    expect([0, 1, 2, 3].map((i) => shiftFor(i, 0, 2))).toEqual([0, -1, -1, 0]);
    expect([0, 1, 2, 3].map((i) => shiftFor(i, 3, 1))).toEqual([0, 1, 1, 0]);
  });
});
