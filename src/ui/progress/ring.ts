/** Beyond this many tasks the segments would be specks, so the ring becomes one arc. */
export const MAX_SEGMENTS = 8;
/** Space between segments, in % of the circle, including their round ends. */
const GAP = 8;

export interface Segment {
  /** Where it starts and how long it is, in % of the circle. */
  readonly start: number;
  readonly length: number;
  /** How much of it is filled, from 0 to 1. */
  readonly fill: number;
}

/** The day as a ring: one segment per task, filled in order as tasks get done. */
export function ringSegments(done: number, total: number): Segment[] {
  if (total <= 0) return [];
  if (total === 1 || total > MAX_SEGMENTS)
    return [{ start: 0, length: 100, fill: Math.min(1, done / total) }];
  const share = 100 / total;
  return Array.from({ length: total }, (_, i) => ({
    start: i * share + GAP / 2,
    length: share - GAP,
    fill: i < done ? 1 : 0,
  }));
}
