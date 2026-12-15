import { addDays, isLocalDate, parseLocalDate, type LocalDate } from '../date';
import { onOrAfterWeekday, type RepeatUnit } from '../repeat';
import type { Found } from './types';

/** Word boundaries that work with accented letters. */
export const B = '(?<![\\p{L}\\p{N}])';
export const E = '(?![\\p{L}\\p{N}])';
export const rx = (source: string) => new RegExp(source, 'giu');

/** Next occurrence of a weekday (0 = Sunday) strictly after today: 1 to 7 days ahead. */
export function nextWeekday(today: LocalDate, weekday: number): LocalDate {
  const current = parseLocalDate(today).getDay();
  const diff = (weekday - current + 7) % 7 || 7;
  return addDays(today, diff);
}

export function nextMonday(today: LocalDate): LocalDate {
  return nextWeekday(today, 1);
}

/** A day and month without a year: this year, or next year if it already passed. */
export function upcomingDate(
  today: LocalDate,
  month: number,
  day: number,
  year?: number,
): LocalDate | null {
  const thisYear = parseLocalDate(today).getFullYear();
  const pad = (n: number) => String(n).padStart(2, '0');
  const build = (y: number) => `${y}-${pad(month)}-${pad(day)}`;
  if (year !== undefined) {
    const full = year < 100 ? 2000 + year : year;
    const value = build(full);
    return isLocalDate(value) ? value : null;
  }
  const candidate = build(thisYear);
  if (!isLocalDate(candidate)) return null;
  return candidate < today
    ? isLocalDate(build(thisYear + 1))
      ? (build(thisYear + 1) as LocalDate)
      : null
    : candidate;
}

export function formatTime(hour: number, minute = 0): string | null {
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Converts a 12h hour with am/pm to 24h. */
/** A bare hour from 1 to 6 ("at 5", "a las 5") almost always means the afternoon. */
export function bareHour(hour: number): number {
  return hour >= 1 && hour <= 6 ? hour + 12 : hour;
}

export function to24(hour: number, meridiem: string | undefined): number {
  if (!meridiem) return hour;
  const pm = meridiem.startsWith('p');
  if (hour === 12) return pm ? 12 : 0;
  return pm ? hour + 12 : hour;
}

export const offset = (today: LocalDate, days: number): Found => ({ due: addDays(today, days) });

/** "every 2 weeks" and the like. */
export const repeatEvery = (unit: RepeatUnit, every = 1): Found => ({ repeat: { unit, every } });

/** "every monday": weekly, first on the next such day (today included). */
export const repeatOnWeekday = (today: LocalDate, weekday: number): Found => ({
  repeat: { unit: 'week', every: 1 },
  due: onOrAfterWeekday(today, weekday),
});
