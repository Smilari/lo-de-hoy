/** What a key press asks for. Row commands act on the task row that has focus. */
export type Shortcut =
  | 'capture'
  | 'next'
  | 'previous'
  | 'complete'
  | 'toggleToday'
  | 'toggleLater'
  | 'moveUp'
  | 'moveDown'
  | 'delete'
  | 'focus'
  | 'undo'
  | 'review'
  | 'newGoal'
  | 'help';

export interface KeyPress {
  readonly key: string;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

const PLAIN: Readonly<Record<string, Shortcut>> = {
  n: 'capture',
  '/': 'capture',
  j: 'next',
  arrowdown: 'next',
  k: 'previous',
  arrowup: 'previous',
  x: 'complete',
  h: 'toggleToday',
  d: 'toggleLater',
  delete: 'delete',
  backspace: 'delete',
  f: 'focus',
  z: 'undo',
  r: 'review',
  o: 'newGoal',
  '?': 'help',
};

const WITH_ALT: Readonly<Record<string, Shortcut>> = {
  arrowup: 'moveUp',
  arrowdown: 'moveDown',
};

/** Maps a key press to a shortcut. Ctrl and Cmd combinations stay with the browser. */
export function shortcutFor(press: KeyPress): Shortcut | null {
  if (press.ctrlKey || press.metaKey) return null;
  const key = press.key.toLowerCase();
  return (press.altKey ? WITH_ALT[key] : PLAIN[key]) ?? null;
}

/** Shortcuts that need a focused task row. */
export const ROW_SHORTCUTS: ReadonlySet<Shortcut> = new Set([
  'complete',
  'toggleToday',
  'toggleLater',
  'moveUp',
  'moveDown',
  'delete',
]);

/** The id to land on after `id` leaves the list: the next one, else the one before. */
export function neighbourOf(ids: readonly string[], id: string): string | null {
  const index = ids.indexOf(id);
  if (index < 0) return null;
  return ids[index + 1] ?? ids[index - 1] ?? null;
}

/** The id `step` places away from `current`, clamped; the first one when nothing has focus. */
export function stepFrom(ids: readonly string[], current: string | null, step: 1 | -1) {
  if (!ids.length) return null;
  const index = current === null ? -1 : ids.indexOf(current);
  if (index < 0) return ids[0] ?? null;
  return ids[Math.max(0, Math.min(ids.length - 1, index + step))] ?? null;
}
