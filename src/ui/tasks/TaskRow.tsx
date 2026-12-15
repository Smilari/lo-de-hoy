import type { LocalDate } from '../../domain/date';
import type { Task } from '../../domain/task';
import type { Translator } from '../../i18n';
import { repeatLabel, whenLabel } from '../format';
import { transitionName } from '../viewTransition';
import { CheckIcon, PlayIcon, RepeatIcon, SunIcon } from '../icons';

export interface TaskRowProps {
  readonly task: Task;
  readonly today: LocalDate;
  readonly i18n: Translator;
  readonly done?: boolean;
  /** Shows a "Do today" button (week and later lists). */
  readonly canPlan?: boolean;
  readonly onToggle: (task: Task) => void;
  readonly onOpen: (task: Task) => void;
  readonly onPlan?: (task: Task) => void;
  /** Shows a focus button (Today); `focusLabel` is the running timer, if any. */
  readonly onFocus?: (task: Task) => void;
  readonly focusLabel?: string | null;
  /** Colour index of the task's goal, if it has an active one. */
  readonly goalColor?: number | null;
  /** Whether the row glides when lists change; off where the task may show twice. */
  readonly animated?: boolean;
  /** Just completed: the check celebrates. A task that was already done just sits there. */
  readonly celebrate?: boolean;
}

export function TaskRow({
  task,
  today,
  i18n,
  done = false,
  canPlan = false,
  onToggle,
  onOpen,
  onPlan,
  onFocus,
  focusLabel = null,
  goalColor = null,
  animated = true,
  celebrate = false,
}: TaskRowProps) {
  const when = whenLabel(task.due, task.time, today, i18n);
  const toggleLabel = i18n.t(done ? 'tasks.reopen' : 'tasks.complete', { title: task.title });
  const justDone = done && celebrate;
  return (
    <li
      class={`task-row${done ? ' task-row--done' : ''}${justDone ? ' task-row--just-done' : ''}`}
      data-id={task.id}
      style={animated ? { viewTransitionName: transitionName(task.id) } : undefined}
    >
      <button
        type="button"
        class="check"
        aria-label={toggleLabel}
        aria-pressed={done}
        onClick={() => {
          onToggle(task);
        }}
      >
        <span class="check__mark">{done && <CheckIcon />}</span>
      </button>
      <button
        type="button"
        class="task-row__body"
        aria-label={i18n.t('tasks.edit', { title: task.title })}
        onClick={() => {
          onOpen(task);
        }}
      >
        <span class="task-row__title">
          {goalColor !== null && (
            <span
              class="goal-dot goal-dot--inline"
              style={{ '--goal': `var(--goal-${String(goalColor)})` }}
              aria-hidden="true"
            />
          )}
          {task.title}
        </span>
        {!done && task.firstStep && <span class="task-row__step">{task.firstStep}</span>}
      </button>
      {when && !done && (
        <span class="task-row__when">
          {task.repeat && (
            <span
              class="task-row__repeat"
              role="img"
              aria-label={repeatLabel(task.repeat, i18n)}
              title={repeatLabel(task.repeat, i18n)}
            >
              <RepeatIcon />
            </span>
          )}
          {when}
        </span>
      )}
      {onFocus && !done && (
        <button
          type="button"
          class={`focus-button${focusLabel ? ' focus-button--running' : ''}`}
          aria-label={i18n.t('focus.open', { title: task.title })}
          onClick={() => {
            onFocus(task);
          }}
        >
          <PlayIcon />
          {focusLabel && <span class="focus-button__time">{focusLabel}</span>}
        </button>
      )}
      {canPlan && onPlan && (
        <button
          type="button"
          class="icon-button"
          aria-label={i18n.t('tasks.doToday')}
          title={i18n.t('tasks.doToday')}
          onClick={() => {
            onPlan(task);
          }}
        >
          <SunIcon />
        </button>
      )}
    </li>
  );
}
