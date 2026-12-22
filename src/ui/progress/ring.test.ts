import { describe, expect, it } from 'vitest';
import { MAX_SEGMENTS, ringSegments } from './ring';

describe('ringSegments', () => {
  it('has one segment per task, filled in order', () => {
    expect(ringSegments(1, 3).map((s) => s.fill)).toEqual([1, 0, 0]);
    expect(ringSegments(0, 0)).toEqual([]);
  });

  it('keeps every segment visible and inside the circle', () => {
    for (let total = 2; total <= MAX_SEGMENTS; total++) {
      const segments = ringSegments(0, total);
      expect(segments).toHaveLength(total);
      for (const s of segments) {
        expect(s.length).toBeGreaterThan(0);
        expect(s.start + s.length).toBeLessThanOrEqual(100);
      }
    }
  });

  it('is a single arc for one task or for many', () => {
    expect(ringSegments(1, 1)).toEqual([{ start: 0, length: 100, fill: 1 }]);
    expect(ringSegments(5, 10)).toEqual([{ start: 0, length: 100, fill: 0.5 }]);
  });
});
