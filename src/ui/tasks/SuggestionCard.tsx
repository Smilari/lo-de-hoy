import type { LocalDate } from '../../domain/date';
import type { Task } from '../../domain/task';
import type { Translator } from '../../i18n';
import type { Suggestion, SuggestionReason } from '../../state/suggest';
import { dayLabel } from '../format';

export interface SuggestionCardProps {
  readonly suggestion: Suggestion;
  readonly today: LocalDate;
  readonly i18n: Translator;
  readonly onAccept: (task: Task) => void;
  readonly onSkip: (task: Task) => void;
}

function reasonText(reason: SuggestionReason, today: LocalDate, i18n: Translator): string {
  switch (reason.kind) {
    case 'overdue':
      return i18n.plural('suggest.overdue', reason.days);
    case 'dueSoon':
      return i18n.t('suggest.dueSoon', { when: dayLabel(reason.due, today, i18n).toLowerCase() });
    case 'firstStep':
      return i18n.t('suggest.firstStep');
    case 'waiting':
      return i18n.plural('suggest.waiting', reason.days);
    case 'next':
      return i18n.t('suggest.next');
  }
}

/** One task worth adding to Today, with the reason it was picked. */
export function SuggestionCard({ suggestion, today, i18n, onAccept, onSkip }: SuggestionCardProps) {
  const { task, reason } = suggestion;
  return (
    <aside class="suggestion" aria-label={i18n.t('suggest.label')}>
      <span class="suggestion__label">{i18n.t('suggest.label')}</span>
      <p class="suggestion__title">{task.title}</p>
      <p class="suggestion__reason">{reasonText(reason, today, i18n)}</p>
      <div class="suggestion__actions">
        <button
          type="button"
          class="button button--primary button--small"
          onClick={() => {
            onAccept(task);
          }}
        >
          {i18n.t('suggest.add')}
        </button>
        <button
          type="button"
          class="button button--ghost button--small"
          onClick={() => {
            onSkip(task);
          }}
        >
          {i18n.t('suggest.another')}
        </button>
      </div>
    </aside>
  );
}
