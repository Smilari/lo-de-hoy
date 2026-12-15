import { describe, expect, it } from 'vitest';
import type { LocalDate } from './date';
import {
  decodeReview,
  GUIDED_STEP,
  isReviewDue,
  stepsLeft,
  tickStep,
  weekOf,
  type Review,
} from './review';

const d = (v: string) => v as LocalDate;

describe('weekly review', () => {
  it('finds the Monday of any day', () => {
    expect(weekOf(d('2026-12-13'))).toBe('2026-12-07'); // Sunday
    expect(weekOf(d('2026-12-14'))).toBe('2026-12-14'); // Monday
    expect(weekOf(d('2026-12-17'))).toBe('2026-12-14');
  });

  const week = d('2026-12-07');
  const tick = (review: Review | undefined, step: string, on = true) =>
    tickStep(review, week, step, on, '2026-12-13T10:00:00Z', d('2026-12-13'));

  it('is due from the chosen day until the week ends, unless every step is ticked', () => {
    expect(isReviewDue(d('2026-12-13'), 0, undefined, [])).toBe(true); // Sunday, review day Sunday
    expect(isReviewDue(d('2026-12-12'), 0, undefined, [])).toBe(false); // Saturday
    expect(isReviewDue(d('2026-12-12'), 5, undefined, [])).toBe(true); // Saturday, review day Friday
    expect(isReviewDue(d('2026-12-14'), 5, undefined, [])).toBe(false); // new week, Monday
    const guided = tick(undefined, GUIDED_STEP);
    expect(isReviewDue(d('2026-12-13'), 0, guided, [])).toBe(false);
    expect(isReviewDue(d('2026-12-13'), 0, guided, ['mail'])).toBe(true);
    expect(isReviewDue(d('2026-12-13'), 0, tick(guided, 'mail'), ['mail'])).toBe(false);
  });

  it('starts the review on the first tick and keeps what is left in order', () => {
    const one = tick(undefined, 'mail');
    expect(one).toEqual({
      id: week,
      doneAt: '2026-12-13T10:00:00Z',
      doneOn: '2026-12-13',
      ticked: ['mail'],
    });
    expect(stepsLeft(one, ['mail', 'finances'])).toEqual(['finances', GUIDED_STEP]);
    expect(tick(one, 'mail', false).ticked).toEqual([]);
    expect(tick(one, 'mail').ticked).toEqual(['mail']);
  });

  it('decodes stored reviews, reading old ones as the guided part done', () => {
    const review = { id: '2026-12-07', doneAt: '2026-12-13T10:00:00Z', doneOn: '2026-12-13' };
    expect(decodeReview({ ...review, ticked: ['mail', 3] })).toEqual({
      ...review,
      ticked: ['mail'],
    });
    expect(decodeReview(review)).toEqual({ ...review, ticked: [GUIDED_STEP] });
    expect(decodeReview({ ...review, id: '2026-12-08' })).toBeNull();
  });
});
