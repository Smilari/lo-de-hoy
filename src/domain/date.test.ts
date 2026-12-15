import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, isLocalDate, toLocalDate, type LocalDate } from './date';

const d = (value: string) => value as LocalDate;

describe('LocalDate', () => {
  it('formats a Date in local time', () => {
    expect(toLocalDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('validates real calendar days only', () => {
    expect(isLocalDate('2026-02-28')).toBe(true);
    expect(isLocalDate('2026-02-30')).toBe(false);
    expect(isLocalDate('2026-2-3')).toBe(false);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays(d('2026-12-30'), 3)).toBe('2027-01-02');
    expect(addDays(d('2026-03-01'), -1)).toBe('2026-02-28');
  });

  it('counts whole days in both directions', () => {
    expect(daysBetween(d('2026-12-13'), d('2026-12-20'))).toBe(7);
    expect(daysBetween(d('2026-12-13'), d('2026-12-10'))).toBe(-3);
  });
});
