import { useEffect, useRef, useState } from 'preact/hooks';
import type { Goal, GoalFields } from '../../domain/goal';
import type { Translator } from '../../i18n';
import type { MilestoneProvider } from '../../platform/ports';
import { MilestoneIdeas } from '../ideas/Ideas';

export interface GoalEditorProps {
  /** Null for a new goal. */
  readonly goal: Goal | null;
  readonly i18n: Translator;
  readonly currentYear: number;
  /** Claude, where it is available; without it there is no suggest button. */
  readonly milestones: MilestoneProvider | null;
  readonly onSave: (fields: Omit<GoalFields, 'color'>) => void;
  readonly onDelete: () => void;
  readonly onAchieve: () => void;
  readonly onClose: () => void;
}

/** Creates or edits a goal: the essentials up top, the if-then plan folded away. */
export function GoalEditor({
  goal,
  i18n,
  currentYear,
  milestones,
  onSave,
  onDelete,
  onAchieve,
  onClose,
}: GoalEditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(goal?.title ?? '');
  const [year, setYear] = useState<number | null>(goal ? goal.targetYear : currentYear + 1);
  const [why, setWhy] = useState(goal?.why ?? '');
  const [milestone, setMilestone] = useState(goal?.nextMilestone ?? '');
  const [obstacle, setObstacle] = useState(goal?.obstacle ?? '');
  const [plan, setPlan] = useState(goal?.ifThenPlan ?? '');

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const years = [
    ...new Set([currentYear, currentYear + 1, ...(year === null ? [] : [year])]),
  ].sort();

  const save = (event: Event) => {
    event.preventDefault();
    if (!title.trim()) return;
    onSave({
      title: title.trim(),
      targetYear: year,
      why: why.trim(),
      nextMilestone: milestone.trim(),
      obstacle: obstacle.trim(),
      ifThenPlan: plan.trim(),
    });
  };

  return (
    <dialog ref={dialog} class="sheet" aria-labelledby="goal-editor-title" onClose={onClose}>
      <form class="sheet__body" onSubmit={save}>
        <h2 id="goal-editor-title" class="sheet__title">
          {i18n.t(goal ? 'goals.editor.editTitle' : 'goals.editor.newTitle')}
        </h2>
        <label class="field">
          <span>{i18n.t('goals.editor.name')}</span>
          <input
            value={title}
            required
            maxLength={120}
            placeholder={i18n.t('goals.editor.namePlaceholder')}
            onInput={(e) => {
              setTitle(e.currentTarget.value);
            }}
          />
        </label>
        <fieldset class="choice">
          <legend>{i18n.t('goals.editor.when')}</legend>
          {[...years, null].map((option) => (
            <label key={option ?? 'none'} class="choice__option">
              <input
                type="radio"
                name="goal-year"
                checked={year === option}
                onChange={() => {
                  setYear(option);
                }}
              />
              <span>{option === null ? i18n.t('goals.noDate') : String(option)}</span>
            </label>
          ))}
        </fieldset>
        <label class="field">
          <span>{i18n.t('goals.editor.milestone')}</span>
          <input
            value={milestone}
            maxLength={120}
            placeholder={i18n.t('goals.editor.milestoneHint')}
            onInput={(e) => {
              setMilestone(e.currentTarget.value);
            }}
          />
        </label>
        {milestones && (
          <MilestoneIdeas
            i18n={i18n}
            provider={milestones}
            request={{
              title,
              targetYear: year,
              why,
              reached: goal?.milestones.map((m) => m.title) ?? [],
            }}
            onPick={setMilestone}
          />
        )}
        <label class="field">
          <span>{i18n.t('goals.editor.why')}</span>
          <input
            value={why}
            maxLength={200}
            placeholder={i18n.t('goals.editor.whyPlaceholder')}
            onInput={(e) => {
              setWhy(e.currentTarget.value);
            }}
          />
        </label>
        <details class="fold" open={Boolean(obstacle || plan)}>
          <summary>{i18n.t('goals.editor.hard')}</summary>
          <label class="field">
            <span>{i18n.t('goals.editor.obstacle')}</span>
            <input
              value={obstacle}
              maxLength={200}
              onInput={(e) => {
                setObstacle(e.currentTarget.value);
              }}
            />
          </label>
          <label class="field">
            <span>{i18n.t('goals.editor.plan')}</span>
            <input
              value={plan}
              maxLength={200}
              onInput={(e) => {
                setPlan(e.currentTarget.value);
              }}
            />
          </label>
        </details>
        {goal && (
          <div class="sheet__quick">
            <button type="button" class="button button--secondary" onClick={onAchieve}>
              {i18n.t('goals.editor.achieve')}
            </button>
          </div>
        )}
        <div class="sheet__actions">
          {goal && (
            <button type="button" class="button button--danger" onClick={onDelete}>
              {i18n.t('goals.editor.delete')}
            </button>
          )}
          <span class="spacer" />
          <button
            type="button"
            class="button button--ghost"
            onClick={() => dialog.current?.close()}
          >
            {i18n.t('goals.editor.cancel')}
          </button>
          <button type="submit" class="button button--primary">
            {i18n.t('goals.editor.save')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
