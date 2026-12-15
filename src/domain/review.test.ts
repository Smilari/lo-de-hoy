import { describe, expect, it } from 'vitest';
import type { LocalDate } from './date';
import { decodeReview, isReviewDue, weekOf } from './review';

const d = (v: string) => v as LocalDate;

describe('weekly review', () => {
  it('finds the Monday of any day', () => {
    expect(weekOf(d('2026-12-13'))).toBe('2026-12-07'); // Sunday
    expect(weekOf(d('2026-12-14'))).toBe('2026-12-14'); // Monday
    expect(weekOf(d('2026-12-17'))).toBe('2026-12-14');
  });

  it('is due from the chosen day until the week ends, unless done', () => {
    expect(isReviewDue(d('2026-12-13'), 0, new Set())).toBe(true); // Sunday, review day Sunday
    expect(isReviewDue(d('2026-12-12'), 0, new Set())).toBe(false); // Saturday
    expect(isReviewDue(d('2026-12-12'), 5, new Set())).toBe(true); // Saturday, review day Friday
    expect(isReviewDue(d('2026-12-14'), 5, new Set())).toBe(false); // new week, Monday
    expect(isReviewDue(d('2026-12-13'), 0, new Set([d('2026-12-07')]))).toBe(false);
  });

  it('decodes stored reviews', () => {
    const review = { id: '2026-12-07', doneAt: '2026-12-13T10:00:00Z', doneOn: '2026-12-13' };
    expect(decodeReview(review)).toEqual(review);
    expect(decodeReview({ ...review, id: '2026-12-08' })).toBeNull();
  });
});
