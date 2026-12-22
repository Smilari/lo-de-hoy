import { useState } from 'preact/hooks';
import { addDays, isLocalDate, type LocalDate } from '../../domain/date';
import type { Task } from '../../domain/task';
import type { Translator } from '../../i18n';
import type { TidyItem } from '../../state/review-steps';
import { CheckIcon } from '../icons';

/** What to do with a waiting task. `keep` leaves an overdue task exactly as it is. */
export type TidyDecision =
  | { readonly kind: 'keep' | 'week' | 'later' | 'drop' }
  | { readonly kind: 'date'; readonly due: LocalDate };

export interface TidyStepProps {
  readonly i18n: Translator;
  readonly today: LocalDate;
  readonly tidy: readonly TidyItem[];
  readonly onDecide: (task: Task, decision: TidyDecision) => void;
  readonly onUndoDecision: () => void;
}

/** One waiting task at a time, so each gets a decision instead of a long list to scan. */
export function TidyStep({ i18n, today, tidy, onDecide, onUndoDecision }: TidyStepProps) {
  // Fixed when the step opens: decided tasks leave the live list and would shift the count.
  const [items] = useState(tidy);
  const [index, setIndex] = useState(0);
  const [last, setLast] = useState<{ title: string; kind: TidyDecision['kind'] } | null>(null);
  const [due, setDue] = useState<string | null>(null);

  if (!items.length) return <p class="review-empty">{i18n.t('review.tidy.empty')}</p>;
  const item = items[index];

  const decide = (task: Task, decision: TidyDecision) => {
    onDecide(task, decision);
    setLast({ title: task.title, kind: decision.kind });
    setDue(null);
    setIndex(index + 1);
  };
  const undo = () => {
    // Keeping an overdue task changes nothing, so there is nothing to revert.
    if (last?.kind !== 'keep') onUndoDecision();
    setLast(null);
    setDue(null);
    setIndex(index - 1);
  };

  return (
    <div class="review-step">
      <p class="review-muted">
        {i18n.t(item ? 'review.tidy.intro' : 'review.tidy.allDecided')}
        {item && ` ${i18n.t('review.tidy.position', { n: index + 1, total: items.length })}`}
      </p>
      {item && (
        <div key={item.task.id} class="tidy-card">
          <div>
            <h3 class="tidy-card__title">{item.task.title}</h3>
            <p class="review-muted">
              {i18n.plural(
                item.from === 'overdue' ? 'review.tidy.overdue' : 'review.tidy.waiting',
                item.days,
              )}
            </p>
          </div>
          {due === null ? (
            <div class="tidy-card__actions">
              <button
                type="button"
                class="button button--secondary button--small"
                onClick={() => {
                  decide(item.task, { kind: item.from === 'overdue' ? 'keep' : 'week' });
                }}
              >
                {i18n.t(item.from === 'overdue' ? 'review.tidy.keep' : 'review.tidy.week')}
              </button>
              {/* A repeating task lives by its own dates: it can only stay or go. */}
              {!item.task.repeat && (
                <>
                  <button
                    type="button"
                    class="button button--secondary button--small"
                    onClick={() => {
                      setDue(addDays(today, 7));
                    }}
                  >
                    {i18n.t('review.tidy.date')}
                  </button>
                  <button
                    type="button"
                    class="button button--secondary button--small"
                    onClick={() => {
                      decide(item.task, { kind: 'later' });
                    }}
                  >
                    {i18n.t(item.from === 'later' ? 'review.tidy.keepLater' : 'review.tidy.later')}
                  </button>
                </>
              )}
              <button
                type="button"
                class="button button--danger button--small"
                onClick={() => {
                  decide(item.task, { kind: 'drop' });
                }}
              >
                {i18n.t('review.tidy.drop')}
              </button>
            </div>
          ) : (
            <form
              class="tidy-card__date"
              onSubmit={(e) => {
                e.preventDefault();
                if (isLocalDate(due) && due >= today) decide(item.task, { kind: 'date', due });
              }}
            >
              <input
                type="date"
                required
                min={today}
                value={due}
                aria-label={i18n.t('review.tidy.dateFor', { title: item.task.title })}
                onInput={(e) => {
                  setDue(e.currentTarget.value);
                }}
              />
              <button
                type="button"
                class="button button--ghost button--small"
                onClick={() => {
                  setDue(null);
                }}
              >
                {i18n.t('review.back')}
              </button>
              <button type="submit" class="button button--primary button--small">
                {i18n.t('review.tidy.saveDate')}
              </button>
            </form>
          )}
        </div>
      )}
      {last && (
        <p key={index} class="tidy-last" role="status">
          <CheckIcon />
          <span>
            {last.title}: {i18n.t(`review.tidy.outcome.${last.kind}`)}
          </span>
          <button type="button" class="button button--ghost button--small" onClick={undo}>
            {i18n.t('review.tidy.undo')}
          </button>
        </p>
      )}
    </div>
  );
}
