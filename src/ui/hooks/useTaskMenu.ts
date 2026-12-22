import { useCallback, useEffect, useState } from 'preact/hooks';

export interface MenuTarget {
  readonly taskId: string;
  readonly x: number;
  readonly y: number;
}

/**
 * Opens a task's quick menu with a right click, or the keyboard's menu key, on any task
 * row. Not with touch: there, press and hold already drags.
 */
export function useTaskMenu(): [MenuTarget | null, () => void] {
  const [target, setTarget] = useState<MenuTarget | null>(null);
  useEffect(() => {
    // Some browsers do not say which pointer opened the menu, so the last press is kept.
    let pointer = '';
    const onDown = (event: PointerEvent) => {
      pointer = event.pointerType;
    };
    const onKey = () => {
      pointer = '';
    };
    const onContextMenu = (event: MouseEvent) => {
      const row = (event.target as Element).closest<HTMLElement>('.task-row[data-id]');
      if (!row?.dataset.id || pointer === 'touch' || event.shiftKey) return;
      event.preventDefault();
      const box = row.getBoundingClientRect();
      // From the keyboard the event may carry no position: open under the row's title.
      const inside =
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom;
      setTarget({
        taskId: row.dataset.id,
        x: inside ? event.clientX : box.left + 48,
        y: inside ? event.clientY : box.bottom,
      });
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('contextmenu', onContextMenu);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('contextmenu', onContextMenu);
    };
  }, []);
  const close = useCallback(() => {
    setTarget(null);
  }, []);
  return [target, close];
}
