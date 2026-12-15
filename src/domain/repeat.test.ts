import { describe, expect, it } from 'vitest';
import type { LocalDate } from './date';
import { decodeRepeat, nextOccurrence, onOrAfterWeekday, type Repeat } from './repeat';

const d = (value: string) => value as LocalDate;
const rep = (unit: Repeat['unit'], every: number, start: string): Repeat => ({
  unit,
  every,
  start: d(start),
});

describe('nextOccurrence', () => {
  it('returns the start while it is still ahead', () => {
    expect(nextOccurrence(rep('week', 1, '2026-12-18'), d('2026-12-13'))).toBe('2026-12-18');
  });

  it('steps by days and weeks from the start', () => {
    expect(nextOccurrence(rep('day', 1, '2026-12-13'), d('2026-12-13'))).toBe('2026-12-14');
    expect(nextOccurrence(rep('day', 3, '2026-12-01'), d('2026-12-13'))).toBe('2026-12-16');
    expect(nextOccurrence(rep('week', 2, '2026-12-04'), d('2026-12-04'))).toBe('2026-12-18');
  });

  it('skips missed occurrences instead of piling them up', () => {
    expect(nextOccurrence(rep('week', 1, '2026-11-02'), d('2026-12-13'))).toBe('2026-12-14');
  });

  it('keeps month-end days without drifting', () => {
    const r = rep('month', 1, '2026-01-31');
    expect(nextOccurrence(r, d('2026-01-31'))).toBe('2026-02-28');
    expect(nextOccurrence(r, d('2026-02-28'))).toBe('2026-03-31');
    expect(nextOccurrence(r, d('2026-04-01'))).toBe('2026-04-30');
  });

  it('handles years and leap days', () => {
    const r = rep('year', 1, '2024-02-29');
    expect(nextOccurrence(r, d('2024-02-29'))).toBe('2025-02-28');
    expect(nextOccurrence(r, d('2027-03-01'))).toBe('2028-02-29');
  });

  it('works across long gaps', () => {
    expect(nextOccurrence(rep('month', 1, '2020-05-15'), d('2026-12-13'))).toBe('2026-12-15');
    expect(nextOccurrence(rep('day', 1, '2020-01-01'), d('2026-12-13'))).toBe('2026-12-14');
  });
});

describe('onOrAfterWeekday', () => {
  it('is today when today is that weekday', () => {
    // 2026-12-14 is a Monday.
    expect(onOrAfterWeekday(d('2026-12-14'), 1)).toBe('2026-12-14');
    expect(onOrAfterWeekday(d('2026-12-13'), 1)).toBe('2026-12-14');
  });
});

describe('decodeRepeat', () => {
  it('accepts valid data and rejects anything else', () => {
    expect(decodeRepeat({ unit: 'week', every: 2, start: '2026-12-13' })).toEqual(
      rep('week', 2, '2026-12-13'),
    );
    expect(decodeRepeat({ unit: 'hour', every: 1, start: '2026-12-13' })).toBeNull();
    expect(decodeRepeat({ unit: 'week', every: 0, start: '2026-12-13' })).toBeNull();
    expect(decodeRepeat({ unit: 'week', every: 1.5, start: '2026-12-13' })).toBeNull();
    expect(decodeRepeat({ unit: 'week', every: 1, start: '13/12/2026' })).toBeNull();
    expect(decodeRepeat('weekly')).toBeNull();
  });
});
