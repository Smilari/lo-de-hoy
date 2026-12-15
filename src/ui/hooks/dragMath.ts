/** Where a dragged row lands: how many other rows have their middle above its middle. */
export function dropIndex(middles: readonly number[], from: number, center: number): number {
  let index = 0;
  middles.forEach((middle, i) => {
    if (i !== from && middle < center) index++;
  });
  return index;
}

/** How far each row of the source list shifts to open a gap at `to` (in row heights). */
export function shiftFor(i: number, from: number, to: number): -1 | 0 | 1 {
  if (i === from) return 0;
  if (from < to && i > from && i <= to) return -1;
  if (to < from && i >= to && i < from) return 1;
  return 0;
}
