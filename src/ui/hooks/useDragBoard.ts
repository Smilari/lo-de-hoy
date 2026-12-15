import { useEffect, useRef } from 'preact/hooks';
import { dropIndex, shiftFor } from './dragMath';

/** A list rows can be dragged within or into (`data-drop` on its container). */
export type Zone = 'overdue' | 'today' | 'week' | 'later';

export interface DragBoardHandlers {
  /** Called once on release, with the list it landed in and the position there. */
  readonly onDrop: (id: string, from: Zone, to: Zone, index: number) => void;
  /** Whether the row may land in another list (shown while dragging). */
  readonly canDrop: (id: string, from: Zone, to: Zone) => boolean;
}

const ROW = '.task-row[data-id]:not(.task-row--done)';
const NO_DRAG = '.check, .icon-button, .focus-button, input, a';
/** Touch needs a short hold so a swipe still scrolls the page. */
const HOLD_MS = 350;
const MOUSE_SLOP = 6;
const TOUCH_SLOP = 8;
const EDGE = 80;

const ZONES = new Set<string>(['overdue', 'today', 'week', 'later']);
const zoneOf = (el: Element | null): HTMLElement | null =>
  el?.closest<HTMLElement>('[data-drop]') ?? null;
const nameOf = (zone: HTMLElement): Zone | null => {
  const name = zone.dataset.drop ?? '';
  return ZONES.has(name) ? (name as Zone) : null;
};
/** Rows that belong to this zone itself, not to a zone nested inside it. */
const rowsIn = (zone: HTMLElement) =>
  [...zone.querySelectorAll<HTMLElement>(ROW)].filter((row) => zoneOf(row) === zone);

interface Pending {
  readonly row: HTMLElement;
  readonly pointerId: number;
  readonly touch: boolean;
  readonly x: number;
  readonly y: number;
  timer: ReturnType<typeof setTimeout> | undefined;
}

interface Drag {
  readonly row: HTMLElement;
  readonly source: HTMLElement;
  readonly from: Zone;
  readonly rows: readonly HTMLElement[];
  readonly index: number;
  /** Row middles in page coordinates, so scrolling while dragging keeps them valid. */
  readonly middles: readonly number[];
  readonly height: number;
  readonly startX: number;
  readonly startY: number;
  readonly startScroll: number;
  x: number;
  y: number;
  target: HTMLElement | null;
  to: number;
}

/**
 * Drag rows within a list or into another one. Rows move with transforms only, so
 * nothing re-renders until the drop. Touch starts with a short hold; a swipe scrolls.
 */
export function useDragBoard(
  boardRef: { current: HTMLElement | null },
  handlers: DragBoardHandlers,
): void {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  }, [handlers]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    let pending: Pending | null = null;
    let drag: Drag | null = null;
    let frame = 0;

    const clearMarks = () => {
      for (const el of board.querySelectorAll('.task-row--insert-before'))
        el.classList.remove('task-row--insert-before');
      for (const el of board.querySelectorAll('[data-drop]'))
        el.classList.remove('drop-zone--over', 'drop-zone--refused', 'drop-zone--insert-end');
    };

    const reset = () => {
      if (pending?.timer) clearTimeout(pending.timer);
      pending = null;
      cancelAnimationFrame(frame);
      if (!drag) return;
      for (const row of drag.rows) {
        row.style.transform = '';
        row.classList.remove('task-row--dragging', 'task-row--shifting');
      }
      clearMarks();
      board.classList.remove('board--dragging');
      drag = null;
    };

    const start = () => {
      if (!pending) return;
      const source = zoneOf(pending.row);
      const from = source ? nameOf(source) : null;
      if (!source || !from) {
        reset();
        return;
      }
      const rows = rowsIn(source);
      const index = rows.indexOf(pending.row);
      const box = pending.row.getBoundingClientRect();
      drag = {
        row: pending.row,
        source,
        from,
        rows,
        index,
        middles: rows.map((row) => {
          const r = row.getBoundingClientRect();
          return r.top + window.scrollY + r.height / 2;
        }),
        height: box.height,
        startX: pending.x,
        startY: pending.y,
        startScroll: window.scrollY,
        x: pending.x,
        y: pending.y,
        target: source,
        to: index,
      };
      // A focused row would keep its focus ring after the drop.
      (document.activeElement as HTMLElement | null)?.blur();
      pending.row.setPointerCapture(pending.pointerId);
      pending.row.classList.add('task-row--dragging');
      for (const row of rows) if (row !== pending.row) row.classList.add('task-row--shifting');
      board.classList.add('board--dragging');
      if (pending.touch && 'vibrate' in navigator) navigator.vibrate(8);
      frame = requestAnimationFrame(autoScroll);
    };

    const update = () => {
      if (!drag) return;
      const d = drag;
      const scrolled = window.scrollY - d.startScroll;
      d.row.style.transform = `translate(${String(d.x - d.startX)}px, ${String(d.y - d.startY + scrolled)}px)`;
      clearMarks();
      const target = zoneOf(document.elementFromPoint(d.x, d.y));
      const to = target && board.contains(target) ? nameOf(target) : null;
      d.target = to ? target : null;
      const pageY = d.y + window.scrollY;

      if (d.target === d.source) {
        d.to = dropIndex(
          d.middles,
          d.index,
          (d.middles[d.index] ?? 0) + (pageY - d.startY - d.startScroll),
        );
        d.rows.forEach((row, i) => {
          if (row === d.row) return;
          const shift = shiftFor(i, d.index, d.to);
          row.style.transform = shift ? `translateY(${String(shift * d.height)}px)` : '';
        });
        return;
      }
      for (const row of d.rows) if (row !== d.row) row.style.transform = '';
      if (!d.target || !to) return;
      const allowed = latest.current.canDrop(d.row.dataset.id ?? '', d.from, to);
      d.target.classList.add('drop-zone--over');
      if (!allowed) {
        d.target.classList.add('drop-zone--refused');
        return;
      }
      const rows = rowsIn(d.target);
      d.to = dropIndex(
        rows.map((row) => {
          const r = row.getBoundingClientRect();
          return r.top + window.scrollY + r.height / 2;
        }),
        -1,
        pageY,
      );
      const before = rows[d.to];
      if (before) before.classList.add('task-row--insert-before');
      else d.target.classList.add('drop-zone--insert-end');
    };

    const autoScroll = () => {
      if (!drag) return;
      const speed =
        drag.y < EDGE
          ? -(EDGE - drag.y) / 4
          : drag.y > innerHeight - EDGE
            ? (drag.y - (innerHeight - EDGE)) / 4
            : 0;
      if (speed) {
        window.scrollBy(0, speed);
        update();
      }
      frame = requestAnimationFrame(autoScroll);
    };

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || drag) return;
      const target = event.target as Element;
      const row = target.closest<HTMLElement>(ROW);
      if (!row || !board.contains(row) || target.closest(NO_DRAG)) return;
      const touch = event.pointerType !== 'mouse';
      pending = {
        row,
        pointerId: event.pointerId,
        touch,
        x: event.clientX,
        y: event.clientY,
        timer: touch ? setTimeout(start, HOLD_MS) : undefined,
      };
    };

    const onMove = (event: PointerEvent) => {
      if (pending && !drag) {
        const distance = Math.hypot(event.clientX - pending.x, event.clientY - pending.y);
        if (pending.touch && distance > TOUCH_SLOP) reset();
        else if (!pending.touch && distance > MOUSE_SLOP) start();
      }
      if (!drag) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      update();
    };

    const onUp = () => {
      if (!drag) {
        reset();
        return;
      }
      const { row, from, source, target, to, index } = drag;
      const toZone = target ? nameOf(target) : null;
      reset();
      // The release would also count as a click that opens the editor.
      const swallow = (event: Event) => {
        event.stopPropagation();
        event.preventDefault();
      };
      board.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => {
        board.removeEventListener('click', swallow, { capture: true });
      }, 0);
      const id = row.dataset.id;
      if (!id || !toZone) return;
      if (target === source && to === index) return;
      if (target !== source && !latest.current.canDrop(id, from, toZone)) return;
      latest.current.onDrop(id, from, toZone, to);
      (document.activeElement as HTMLElement | null)?.blur();
    };

    const onTouchMove = (event: TouchEvent) => {
      if (drag) event.preventDefault();
    };
    const onContextMenu = (event: Event) => {
      if (pending || drag) event.preventDefault();
    };

    board.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', reset);
    board.addEventListener('touchmove', onTouchMove, { passive: false });
    board.addEventListener('contextmenu', onContextMenu);
    return () => {
      reset();
      board.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', reset);
      board.removeEventListener('touchmove', onTouchMove);
      board.removeEventListener('contextmenu', onContextMenu);
    };
  }, [boardRef]);
}
