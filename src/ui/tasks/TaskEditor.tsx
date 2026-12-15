import { useEffect, useRef, useState } from 'preact/hooks';
import { isLocalDate, type LocalDate } from '../../domain/date';
import {
  isValidInterval,
  MAX_REPEAT_INTERVAL,
  REPEAT_UNITS,
  type Repeat,
  type RepeatUnit,
} from '../../domain/repeat';
import type { Task } from '../../domain/task';
import type { Translator } from '../../i18n';
import type { Goal } from '../../domain/goal';
import type { FirstStepProvider } from '../../platform/ports';
import type { EditableFields } from '../../state/tasks';
import { FirstStepIdeas } from './FirstStepIdeas';

export interface TaskEditorProps {
  readonly task: Task;
  readonly i18n: Translator;
  readonly today: LocalDate;
  readonly firstSteps: FirstStepProvider | null;
  /** Active goals the task can belong to. */
  readonly goals: readonly Goal[];
  readonly isToday: boolean;
  readonly canPlanToday: boolean;
  readonly onSave: (changes: Partial<EditableFields>) => void;
  readonly onDelete: () => void;
  readonly onTogglePlan: () => void;
  readonly onMove: (direction: -1 | 1) => void;
  readonly onClose: () => void;
}

/** Edits one task in a native modal dialog (focus trap and Escape for free). */
/**
 * Keeps the repeat's anchor when nothing about it changed, so a task on the 31st
 * keeps coming back at the end of the month; otherwise it restarts from the due date.
 */
function nextRepeat(
  task: Task,
  unit: RepeatUnit | 'none',
  every: number,
  due: LocalDate,
): Repeat | null {
  if (unit === 'none') return null;
  const current = task.repeat;
  if (current?.unit === unit && current.every === every && task.due === due) return current;
  return { unit, every, start: due };
}

export function TaskEditor({
  task,
  i18n,
  today,
  firstSteps,
  goals,
  isToday,
  canPlanToday,
  onSave,
  onDelete,
  onTogglePlan,
  onMove,
  onClose,
}: TaskEditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(task.title);
  const [firstStep, setFirstStep] = useState(task.firstStep);
  const [note, setNote] = useState(task.note);
  const [due, setDue] = useState<string>(task.due ?? '');
  const [time, setTime] = useState<string>(task.time ?? '');
  const [someday, setSomeday] = useState(task.someday);
  const [goalId, setGoalId] = useState(task.goalId);
  const [unit, setUnit] = useState<RepeatUnit | 'none'>(task.repeat?.unit ?? 'none');
  const [every, setEvery] = useState(String(task.repeat?.every ?? 1));

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const save = (event: Event) => {
    event.preventDefault();
    if (!title.trim()) return;
    const interval = Number(every);
    const chosenDue = isLocalDate(due) ? due : null;
    // A repeat needs a date to start from: today unless one was set.
    const finalDue = chosenDue ?? (unit === 'none' ? null : today);
    onSave({
      title,
      firstStep: firstStep.trim(),
      note: note.trim(),
      due: finalDue,
      time: /^\d{2}:\d{2}$/.test(time) ? time : null,
      someday,
      goalId,
      repeat:
        finalDue === null
          ? null
          : nextRepeat(task, unit, isValidInterval(interval) ? interval : 1, finalDue),
    });
  };

  return (
    <dialog ref={dialog} class="sheet" aria-labelledby="editor-title" onClose={onClose}>
      <form class="sheet__body" onSubmit={save}>
        <h2 id="editor-title" class="sheet__title">
          {i18n.t('editor.title')}
        </h2>
        <label class="field">
          <span>{i18n.t('editor.task')}</span>
          <input
            value={title}
            required
            maxLength={200}
            onInput={(e) => {
              setTitle(e.currentTarget.value);
            }}
          />
        </label>
        <label class="field">
          <span>{i18n.t('editor.firstStep')}</span>
          <input
            value={firstStep}
            maxLength={200}
            placeholder={i18n.t('editor.firstStepHint')}
            onInput={(e) => {
              setFirstStep(e.currentTarget.value);
            }}
          />
        </label>
        <FirstStepIdeas
          i18n={i18n}
          title={title}
          note={note}
          provider={firstSteps}
          onPick={setFirstStep}
        />
        <div class="field-row">
          <label class="field">
            <span>{i18n.t('editor.due')}</span>
            <input
              type="date"
              value={due}
              onInput={(e) => {
                setDue(e.currentTarget.value);
              }}
            />
          </label>
          <label class="field">
            <span>{i18n.t('editor.time')}</span>
            <input
              type="time"
              value={time}
              onInput={(e) => {
                setTime(e.currentTarget.value);
              }}
            />
          </label>
        </div>
        <div class="field-row">
          <label class="field">
            <span>{i18n.t('editor.repeat')}</span>
            <select
              value={unit}
              onChange={(e) => {
                setUnit(e.currentTarget.value as RepeatUnit | 'none');
              }}
            >
              <option value="none">{i18n.t('editor.repeatNever')}</option>
              {REPEAT_UNITS.map((option) => (
                <option key={option} value={option}>
                  {i18n.t(`repeat.kind.${option}`)}
                </option>
              ))}
            </select>
          </label>
          {unit !== 'none' && (
            <label class="field field--narrow">
              <span>{i18n.t('editor.repeatEvery')}</span>
              <span class="field__inline">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_REPEAT_INTERVAL}
                  value={every}
                  onInput={(e) => {
                    setEvery(e.currentTarget.value);
                  }}
                />
                <span class="field__suffix">
                  {i18n.plural(`repeat.unit.${unit}`, Number(every) || 1)}
                </span>
              </span>
            </label>
          )}
        </div>
        {(goals.length > 0 || goalId !== null) && (
          <fieldset class="choice">
            <legend>{i18n.t('goals.taskGoal')}</legend>
            {[null, ...goals].map((goal) => (
              <label key={goal?.id ?? 'none'} class="choice__option">
                <input
                  type="radio"
                  name="task-goal"
                  checked={goalId === (goal?.id ?? null)}
                  onChange={() => {
                    setGoalId(goal?.id ?? null);
                  }}
                />
                {goal && (
                  <span
                    class="goal-dot"
                    style={{ '--goal': `var(--goal-${String(goal.color)})` }}
                    aria-hidden="true"
                  />
                )}
                <span>{goal ? goal.title : i18n.t('goals.none')}</span>
              </label>
            ))}
          </fieldset>
        )}
        <label class="field">
          <span>{i18n.t('editor.note')}</span>
          <textarea
            rows={3}
            value={note}
            maxLength={4000}
            onInput={(e) => {
              setNote(e.currentTarget.value);
            }}
          />
        </label>
        <label class="toggle">
          <input
            type="checkbox"
            checked={someday}
            onChange={(e) => {
              setSomeday(e.currentTarget.checked);
            }}
          />
          <span>{i18n.t('editor.someday')}</span>
        </label>
        <div class="sheet__quick">
          <button
            type="button"
            class="button button--secondary"
            disabled={!isToday && !canPlanToday}
            onClick={onTogglePlan}
          >
            {i18n.t(isToday ? 'tasks.notToday' : 'tasks.doToday')}
          </button>
          <button
            type="button"
            class="button button--ghost"
            onClick={() => {
              onMove(-1);
            }}
          >
            {i18n.t('editor.moveUp')}
          </button>
          <button
            type="button"
            class="button button--ghost"
            onClick={() => {
              onMove(1);
            }}
          >
            {i18n.t('editor.moveDown')}
          </button>
        </div>
        <div class="sheet__actions">
          <button type="button" class="button button--danger" onClick={onDelete}>
            {i18n.t('editor.delete')}
          </button>
          <span class="spacer" />
          <button
            type="button"
            class="button button--ghost"
            onClick={() => dialog.current?.close()}
          >
            {i18n.t('editor.cancel')}
          </button>
          <button type="submit" class="button button--primary">
            {i18n.t('editor.save')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
