import type { LocalDate } from '../domain/date';
import type { ProgressEvent } from '../domain/events';
import { tickStep, type Review } from '../domain/review';

/** Weekly reviews by week. Not undoable: unticking a step is the way back. */
export interface ReviewState {
  readonly reviews: ReadonlyMap<LocalDate, Review>;
}

export type ReviewAction =
  | {
      readonly type: 'tick';
      readonly week: LocalDate;
      readonly step: string;
      readonly on: boolean;
      readonly at: string;
      readonly day: LocalDate;
    }
  | { readonly type: 'import'; readonly reviews: readonly Review[] }
  | { readonly type: 'sync'; readonly reviews: readonly Review[] };

export const emptyReviews: ReviewState = { reviews: new Map() };

export function reduceReviews(state: ReviewState, action: ReviewAction): ReviewState {
  switch (action.type) {
    case 'sync':
      return { reviews: new Map(action.reviews.map((r) => [r.id, r])) };
    case 'tick': {
      const current = state.reviews.get(action.week);
      if ((current?.ticked.includes(action.step) ?? false) === action.on) return state;
      const review = tickStep(current, action.week, action.step, action.on, action.at, action.day);
      return { reviews: new Map(state.reviews).set(review.id, review) };
    }
    case 'import': {
      const fresh = action.reviews.filter((r) => !state.reviews.has(r.id));
      if (!fresh.length) return state;
      const reviews = new Map(state.reviews);
      for (const r of fresh) reviews.set(r.id, r);
      return { reviews };
    }
  }
}

export function reviewEvents(state: ReviewState): ProgressEvent[] {
  return [...state.reviews.values()].map((r) => ({ kind: 'weekly-review-done', day: r.doneOn }));
}
