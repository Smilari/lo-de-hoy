import { useState } from 'preact/hooks';
import { ROUTINE_LIMIT, ROUTINE_TITLE_MAX, type RoutineStep } from '../../domain/routine';
import type { Translator } from '../../i18n';
import { ChevronIcon, CloseIcon, PlusIcon } from '../icons';

export interface RoutineEditorProps {
  readonly i18n: Translator;
  readonly steps: readonly RoutineStep[];
  readonly onAdd: (title: string) => void;
  readonly onRename: (id: string, title: string) => void;
  readonly onRemove: (id: string) => void;
  readonly onMove: (id: string, direction: -1 | 1) => void;
}

/** The person's own weekly review steps: add, rename on leaving the field, reorder, remove. */
export function RoutineEditor({
  i18n,
  steps,
  onAdd,
  onRename,
  onRemove,
  onMove,
}: RoutineEditorProps) {
  const [draft, setDraft] = useState('');
  const full = steps.length >= ROUTINE_LIMIT;
  return (
    <fieldset class="routine-editor">
      <legend>{i18n.t('review.routine.settings')}</legend>
      <p class="field__hint">{i18n.t('review.routine.hint')}</p>
      {steps.length > 0 && (
        <ul class="routine-editor__list">
          {steps.map((step, index) => (
            <li key={step.id} class="routine-editor__item">
              <input
                value={step.title}
                maxLength={ROUTINE_TITLE_MAX}
                aria-label={i18n.t('review.routine.stepLabel', { n: index + 1 })}
                onBlur={(e) => {
                  const title = e.currentTarget.value.trim();
                  if (title) onRename(step.id, title);
                  else e.currentTarget.value = step.title;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
              />
              <button
                type="button"
                class="icon-button icon-button--up"
                disabled={index === 0}
                aria-label={i18n.t('review.routine.up', { title: step.title })}
                onClick={() => {
                  onMove(step.id, -1);
                }}
              >
                <ChevronIcon />
              </button>
              <button
                type="button"
                class="icon-button"
                disabled={index === steps.length - 1}
                aria-label={i18n.t('review.routine.down', { title: step.title })}
                onClick={() => {
                  onMove(step.id, 1);
                }}
              >
                <ChevronIcon />
              </button>
              <button
                type="button"
                class="icon-button"
                aria-label={i18n.t('review.routine.remove', { title: step.title })}
                onClick={() => {
                  onRemove(step.id);
                }}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <form
          class="step-capture"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onAdd(draft.trim());
            setDraft('');
          }}
        >
          <input
            value={draft}
            maxLength={ROUTINE_TITLE_MAX}
            placeholder={i18n.t('review.routine.addPlaceholder')}
            aria-label={i18n.t('review.routine.add')}
            onInput={(e) => {
              setDraft(e.currentTarget.value);
            }}
          />
          <button type="submit" class="icon-button" aria-label={i18n.t('review.routine.add')}>
            <PlusIcon />
          </button>
        </form>
      )}
    </fieldset>
  );
}
