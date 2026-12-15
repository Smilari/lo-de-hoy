import { describe, expect, it } from 'vitest';
import { swipeAction, swipeIntent, triggerDistance } from './swipeMath';

describe('swipe', () => {
  it('waits for a clear direction before deciding', () => {
    expect(swipeIntent(4, 3)).toBeNull();
    expect(swipeIntent(30, 5)).toBe('swipe');
    expect(swipeIntent(-30, 5)).toBe('swipe');
    expect(swipeIntent(12, 20)).toBe('scroll');
  });

  it('triggers at a share of the row, capped on wide screens', () => {
    expect(triggerDistance(300)).toBe(105);
    expect(triggerDistance(1000)).toBe(120);
  });

  it('completes to the right, deletes to the left, and ignores short swipes', () => {
    expect(swipeAction(130, 400)).toBe('complete');
    expect(swipeAction(-130, 400)).toBe('delete');
    expect(swipeAction(60, 400)).toBeNull();
  });
});
