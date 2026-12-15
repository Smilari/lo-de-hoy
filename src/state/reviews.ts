import type { LocalDate } from '../domain/date';
import type { ProgressEvent } from '../domain/events';
import type { Review } from '../domain/review';

/** Finished weekly reviews by week. Not undoable: a review is a record, not an edit. */
export interface ReviewState {
  readonly reviews: ReadonlyMap<LocalDate, Review>;
}

export type ReviewAction =
  | { readonly type: 'complete'; readonly review: Review }
  | { readonly type: 'import'; readonly reviews: readonly Review[] }
  | { readonly type: 'sync'; readonly reviews: readonly Review[] };

export const emptyReviews: ReviewState = { reviews: new Map() };

export function reduceReviews(state: ReviewState, action: ReviewAction): ReviewState {
  switch (action.type) {
    case 'sync':
      return { reviews: new Map(action.reviews.map((r) => [r.id, r])) };
    case 'complete':
      if (state.reviews.has(action.review.id)) return state;
      return { reviews: new Map(state.reviews).set(action.review.id, action.review) };
    case 'import': {
      const fresh = action.reviews.filter((r) => !state.reviews.has(r.id));
      if (!fresh.length) return state;
      const reviews = new Map(state.reviews);
      for (const r of fresh) reviews.set(r.id, r);
      return { reviews };
    }
  }
}

export function reviewedWeeks(state: ReviewState): ReadonlySet<LocalDate> {
  return new Set(state.reviews.keys());
}

export function reviewEvents(state: ReviewState): ProgressEvent[] {
  return [...state.reviews.values()].map((r) => ({ kind: 'weekly-review-done', day: r.doneOn }));
}
