import { addDays, daysBetween, isLocalDate, parseLocalDate, type LocalDate } from './date';

export type RepeatUnit = 'day' | 'week' | 'month' | 'year';
export const REPEAT_UNITS: readonly RepeatUnit[] = ['day', 'week', 'month', 'year'];

/** How often something repeats, without saying from when: "every 2 weeks". */
export interface RepeatPattern {
  readonly unit: RepeatUnit;
  /** Interval, 1 or more. */
  readonly every: number;
}

/**
 * A repeat anchored to its first occurrence. Occurrences are `start + k * every units`,
 * always computed from `start`, so a task on the 31st comes back on the last day of
 * shorter months and returns to the 31st afterwards (no drift).
 */
export interface Repeat extends RepeatPattern {
  readonly start: LocalDate;
}

export const MAX_REPEAT_INTERVAL = 99;

const pad = (n: number) => String(n).padStart(2, '0');

function addMonthsClamped(start: LocalDate, months: number): LocalDate {
  const date = parseLocalDate(start);
  const day = date.getDate();
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return `${String(target.getFullYear())}-${pad(target.getMonth() + 1)}-${pad(Math.min(day, lastDay))}` as LocalDate;
}

/** The k-th occurrence (k = 0 is `start`). */
export function occurrence(repeat: Repeat, k: number): LocalDate {
  switch (repeat.unit) {
    case 'day':
      return addDays(repeat.start, k * repeat.every);
    case 'week':
      return addDays(repeat.start, k * repeat.every * 7);
    case 'month':
      return addMonthsClamped(repeat.start, k * repeat.every);
    case 'year':
      return addMonthsClamped(repeat.start, k * repeat.every * 12);
  }
}

/** First occurrence strictly after `after`. Missed occurrences are skipped, never piled up. */
export function nextOccurrence(repeat: Repeat, after: LocalDate): LocalDate {
  const days = daysBetween(repeat.start, after);
  if (days < 0) return repeat.start;
  // Estimate how many steps fit, then settle on the exact one.
  const approxDays = { day: 1, week: 7, month: 30.44, year: 365.25 }[repeat.unit] * repeat.every;
  let k = Math.max(0, Math.floor(days / approxDays) - 1);
  while (occurrence(repeat, k) <= after) k++;
  return occurrence(repeat, k);
}

export function isRepeatUnit(value: unknown): value is RepeatUnit {
  return typeof value === 'string' && (REPEAT_UNITS as readonly string[]).includes(value);
}

export function isValidInterval(value: unknown): value is number {
  return (
    Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_REPEAT_INTERVAL
  );
}

/** Validates an untrusted value into a Repeat, or null. */
export function decodeRepeat(raw: unknown): Repeat | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isRepeatUnit(r.unit) || !isValidInterval(r.every)) return null;
  if (typeof r.start !== 'string' || !isLocalDate(r.start)) return null;
  return { unit: r.unit, every: r.every, start: r.start };
}

/** Same weekday on or after `from` (0 = Sunday): the first occurrence of "every monday". */
export function onOrAfterWeekday(from: LocalDate, weekday: number): LocalDate {
  const current = parseLocalDate(from).getDay();
  return addDays(from, (weekday - current + 7) % 7);
}
