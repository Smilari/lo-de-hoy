/** How far a finger moves before the gesture is read as a swipe or a scroll. */
export const DECIDE_PX = 10;
/** A swipe counts once it travels this share of the row, up to `MAX_TRIGGER_PX`. */
const TRIGGER_SHARE = 0.35;
const MAX_TRIGGER_PX = 120;

export type SwipeIntent = 'swipe' | 'scroll' | null;
export type SwipeAction = 'complete' | 'delete';

/** Mostly sideways is a swipe; anything else is left to the page as a scroll. */
export function swipeIntent(dx: number, dy: number): SwipeIntent {
  if (Math.hypot(dx, dy) < DECIDE_PX) return null;
  return Math.abs(dx) > Math.abs(dy) * 1.2 ? 'swipe' : 'scroll';
}

export function triggerDistance(width: number): number {
  return Math.min(MAX_TRIGGER_PX, width * TRIGGER_SHARE);
}

/** Right completes, left deletes; short of the trigger distance, nothing happens. */
export function swipeAction(dx: number, width: number): SwipeAction | null {
  const trigger = triggerDistance(width);
  if (dx >= trigger) return 'complete';
  if (dx <= -trigger) return 'delete';
  return null;
}
