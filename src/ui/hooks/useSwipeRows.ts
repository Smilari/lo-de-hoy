import { useEffect, useRef } from 'preact/hooks';
import { settled } from '../viewTransition';
import { swipeAction, swipeIntent, triggerDistance, type SwipeAction } from './swipeMath';

const ROW = '.task-row[data-id]:not(.task-row--done)';
const NO_SWIPE = '.check, .icon-button, .focus-button, input, a';
const FLY_MS = 180;

interface Gesture {
  readonly row: HTMLElement;
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  swiping: boolean;
  armed: boolean;
  dx: number;
}

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function clear(row: HTMLElement) {
  row.classList.remove('task-row--swiping', 'task-row--settling');
  row.parentElement?.classList.remove('task-list--swiping');
  row.style.removeProperty('--swipe-x');
  delete row.dataset.swipe;
  delete row.dataset.armed;
}

/**
 * Swipe a row sideways with a finger: right completes it, left deletes it. The row
 * follows the finger; short of the trigger distance it springs back. Mouse users
 * drag instead, and a mostly vertical move stays a scroll.
 */
export function useSwipeRows(
  boardRef: { current: HTMLElement | null },
  onSwipe: (id: string, action: SwipeAction) => void,
): void {
  const latest = useRef(onSwipe);
  useEffect(() => {
    latest.current = onSwipe;
  }, [onSwipe]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    let gesture: Gesture | null = null;

    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || gesture) return;
      const target = event.target as Element;
      const row = target.closest<HTMLElement>(ROW);
      if (!row || !board.contains(row) || target.closest(NO_SWIPE)) return;
      gesture = {
        row,
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        width: row.getBoundingClientRect().width,
        swiping: false,
        armed: false,
        dx: 0,
      };
    };

    const onMove = (event: PointerEvent) => {
      const g = gesture;
      if (g?.pointerId !== event.pointerId) return;
      const dx = event.clientX - g.x;
      if (!g.swiping) {
        const intent = swipeIntent(dx, event.clientY - g.y);
        if (intent === 'scroll' || board.classList.contains('board--dragging')) gesture = null;
        if (intent !== 'swipe' || !gesture) return;
        g.swiping = true;
        g.row.setPointerCapture(g.pointerId);
        g.row.classList.add('task-row--swiping');
        g.row.parentElement?.classList.add('task-list--swiping');
      }
      g.dx = dx;
      g.row.style.setProperty('--swipe-x', `${String(dx)}px`);
      g.row.dataset.swipe = dx >= 0 ? 'complete' : 'delete';
      const armed = Math.abs(dx) >= triggerDistance(g.width);
      if (armed !== g.armed) {
        g.armed = armed;
        if (armed) {
          g.row.dataset.armed = '';
          if ('vibrate' in navigator) navigator.vibrate(8);
        } else delete g.row.dataset.armed;
      }
    };

    const finish = (commit: boolean) => {
      const g = gesture;
      gesture = null;
      if (!g?.swiping) return;
      // The lift would also count as a tap that opens the editor.
      const swallow = (event: Event) => {
        event.stopPropagation();
        event.preventDefault();
      };
      board.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => {
        board.removeEventListener('click', swallow, { capture: true });
      }, 0);

      const action = commit ? swipeAction(g.dx, g.width) : null;
      const id = g.row.dataset.id;
      const settle = (x: number, done: () => void) => {
        if (reducedMotion()) {
          done();
          return;
        }
        g.row.classList.add('task-row--settling');
        g.row.style.setProperty('--swipe-x', `${String(x)}px`);
        setTimeout(done, FLY_MS);
      };
      if (!action || !id) {
        settle(0, () => {
          clear(g.row);
        });
        return;
      }
      settle(Math.sign(g.dx) * g.width, () => {
        // The row stays out of view until the change is in, so it does not flash back.
        latest.current(id, action);
        void settled().then(() => {
          clear(g.row);
        });
      });
    };

    const onUp = () => {
      finish(true);
    };
    const onCancel = () => {
      finish(false);
    };

    board.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      board.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [boardRef]);
}
