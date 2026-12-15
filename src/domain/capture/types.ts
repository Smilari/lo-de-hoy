import type { LocalDate } from '../date';
import type { RepeatPattern } from '../repeat';

export interface Found {
  readonly due?: LocalDate;
  readonly time?: string;
  readonly today?: boolean;
  readonly repeat?: RepeatPattern;
}

export interface Rule {
  /** Repeat rules run first, so "every monday" is not read as a single monday. */
  readonly kind: 'repeat' | 'date' | 'time';
  /** Runs on lowercased, accent-free text of the same length as the original. */
  readonly pattern: RegExp;
  readonly resolve: (match: RegExpExecArray, today: LocalDate) => Found | null;
}

export interface Grammar {
  readonly rules: readonly Rule[];
  /** Small words that introduce a date or time ("on", "el"); removed with it. */
  readonly connectors: readonly string[];
}
