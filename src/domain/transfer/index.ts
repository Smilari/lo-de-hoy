import type { LocalDate } from '../date';
import type { Goal } from '../goal';
import type { Review } from '../review';
import type { RoutineStep } from '../routine';
import type { Task } from '../task';
import { isBackup, readBackup } from './backup';
import { isLegacyExport, readLegacy } from './legacy';

export { createBackup, type Backup, type BackupContent } from './backup';
export { readLegacy } from './legacy';

/** Our own export, or one from the previous single-file Lo de Hoy. */
export type ImportSource = 'backup' | 'legacy';

export interface ImportPreview {
  readonly source: ImportSource;
  readonly tasks: readonly Task[];
  readonly goals: readonly Goal[];
  readonly reviews: readonly Review[];
  /** Added only where there is no routine yet. */
  readonly routine: readonly RoutineStep[];
  /** Tasks left out on purpose (let go in the previous app). */
  readonly skipped: number;
  /** Entries that could not be read. */
  readonly invalid: number;
}

/** Recognises an import file's format and reads it, or returns null for an unknown file. */
export function readImport(
  raw: unknown,
  toDay: (iso: string) => LocalDate | null,
): ImportPreview | null {
  if (isBackup(raw)) return { source: 'backup', skipped: 0, ...readBackup(raw) };
  if (isLegacyExport(raw)) {
    const { droppedSkipped, ...content } = readLegacy(raw, toDay);
    return { source: 'legacy', skipped: droppedSkipped, ...content };
  }
  return null;
}
