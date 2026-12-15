import { useEffect, useRef, useState } from 'preact/hooks';
import type { Goal } from '../../domain/goal';
import type { Task, TaskId } from '../../domain/task';
import type { Translator } from '../../i18n';
import type { TidyItem, WeekSummary } from '../../state/review-steps';
import { CheckIcon } from '../icons';

export interface ReviewSheetProps {
  readonly i18n: Translator;
  readonly summary: WeekSummary;
  readonly tidy: readonly TidyItem[];
  readonly goals: readonly Goal[];
  readonly plannedSteps: ReadonlyMap<string, number>;
  readonly onPark: (task: Task) => void;
  readonly onDrop: (task: Task) => void;
  readonly onSetMilestone: (goal: Goal, title: string) => void;
  readonly onAddStep: (goal: Goal, title: string) => void;
  readonly onFinish: () => void;
  readonly onClose: () => void;
}

const STEPS = 3;
const SHOWN_DONE = 6;

function WeekStep({ i18n, summary }: { i18n: Translator; summary: WeekSummary }) {
  const count = summary.done.length;
  return (
    <div class="review-step">
      <p class="review-big">{i18n.plural('review.week.done', count)}</p>
      {count === 0 && <p class="review-muted">{i18n.t('review.week.quiet')}</p>}
      {count > 0 && (
        <ul class="review-done">
          {summary.done.slice(0, SHOWN_DONE).map((t) => (
            <li key={t.id}>
              <CheckIcon /> {t.title}
            </li>
          ))}
          {count > SHOWN_DONE && (
            <li class="review-muted">{i18n.plural('review.week.more', count - SHOWN_DONE)}</li>
          )}
        </ul>
      )}
      {summary.milestones.length > 0 && (
        <>
          <h3 class="review-sub">{i18n.t('review.week.milestones')}</h3>
          <ul class="review-done">
            {summary.milestones.map((m) => (
              <li key={`${m.goal.id}-${m.title}`}>
                <span
                  class="goal-dot"
                  style={{ '--goal': `var(--goal-${String(m.goal.color)})` }}
                />
                {m.title} <span class="review-muted">· {m.goal.title}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function TidyStep(props: ReviewSheetProps) {
  const { i18n } = props;
  const [handled, setHandled] = useState<ReadonlySet<TaskId>>(new Set());
  const items = props.tidy.filter((item) => !handled.has(item.task.id));
  const done = (task: Task) => {
    setHandled((prev) => new Set([...prev, task.id]));
  };
  return (
    <div class="review-step">
      <p class="review-muted">{i18n.t('review.tidy.intro')}</p>
      {items.length === 0 ? (
        <p class="review-empty">{i18n.t('review.tidy.empty')}</p>
      ) : (
        <ul class="tidy-list">
          {items.map(({ task, reason }) => (
            <li key={task.id} class="tidy-item">
              <div>
                <span class="tidy-item__title">{task.title}</span>
                <span class="review-muted">
                  {i18n.plural(
                    reason.kind === 'overdue' ? 'review.tidy.overdue' : 'review.tidy.waiting',
                    reason.days,
                  )}
                </span>
              </div>
              <div class="tidy-item__actions">
                <button
                  type="button"
                  class="button button--ghost button--small"
                  onClick={() => {
                    done(task);
                  }}
                >
                  {i18n.t('review.tidy.keep')}
                </button>
                {/* Parking drops the date, which a repeating task needs. */}
                {!task.repeat && (
                  <button
                    type="button"
                    class="button button--secondary button--small"
                    onClick={() => {
                      props.onPark(task);
                      done(task);
                    }}
                  >
                    {i18n.t('review.tidy.later')}
                  </button>
                )}
                <button
                  type="button"
                  class="button button--danger button--small"
                  onClick={() => {
                    props.onDrop(task);
                    done(task);
                  }}
                >
                  {i18n.t('review.tidy.drop')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GoalStep({
  goal,
  i18n,
  planned,
  onSetMilestone,
  onAddStep,
}: {
  goal: Goal;
  i18n: Translator;
  planned: number;
  onSetMilestone: (title: string) => void;
  onAddStep: (title: string) => void;
}) {
  const [milestone, setMilestone] = useState('');
  const [step, setStep] = useState('');
  const [added, setAdded] = useState<string[]>([]);
  return (
    <li class="review-goal" style={{ '--goal': `var(--goal-${String(goal.color)})` }}>
      <h3>
        <span class="goal-dot" aria-hidden="true" /> {goal.title}
      </h3>
      {goal.nextMilestone ? (
        <p class="review-muted">
          {i18n.t('goals.nextMilestone')}: {goal.nextMilestone}
        </p>
      ) : (
        <form
          class="step-capture"
          onSubmit={(e) => {
            e.preventDefault();
            if (milestone.trim()) onSetMilestone(milestone.trim());
          }}
        >
          <input
            value={milestone}
            maxLength={120}
            placeholder={i18n.t('review.goals.milestonePlaceholder')}
            aria-label={`${i18n.t('goals.nextMilestone')}: ${goal.title}`}
            onInput={(e) => {
              setMilestone(e.currentTarget.value);
            }}
          />
          <button type="submit" class="icon-button" aria-label={i18n.t('goals.editor.save')}>
            <CheckIcon />
          </button>
        </form>
      )}
      {planned > 0 && <p class="review-muted">{i18n.plural('review.goals.planned', planned)}</p>}
      {added.map((title) => (
        <p key={title} class="review-added">
          <CheckIcon /> {title}
        </p>
      ))}
      <form
        class="step-capture"
        onSubmit={(e) => {
          e.preventDefault();
          if (!step.trim()) return;
          onAddStep(step.trim());
          setAdded((prev) => [...prev, step.trim()]);
          setStep('');
        }}
      >
        <input
          value={step}
          maxLength={200}
          placeholder={i18n.t('review.goals.stepPlaceholder')}
          aria-label={i18n.t('goals.addStepLabel', { title: goal.title })}
          onInput={(e) => {
            setStep(e.currentTarget.value);
          }}
        />
        <button type="submit" class="icon-button" aria-label={i18n.t('goals.addStep')}>
          <CheckIcon />
        </button>
      </form>
    </li>
  );
}

/** The weekly review: look back, tidy up, one step per goal. Leaving midway changes nothing else. */
export function ReviewSheet(props: ReviewSheetProps) {
  const { i18n } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(1);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const titles = ['review.week.title', 'review.tidy.title', 'review.goals.title'] as const;

  return (
    <dialog
      ref={dialog}
      class="sheet review"
      aria-labelledby="review-title"
      onClose={props.onClose}
    >
      <div class="sheet__body">
        <div class="review-progress" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span key={n} class={n <= step ? 'is-on' : ''} />
          ))}
        </div>
        <p class="review-muted">{i18n.t('review.stepOf', { step, total: STEPS })}</p>
        <h2 id="review-title" class="sheet__title">
          {i18n.t(titles[step - 1] ?? 'review.title')}
        </h2>

        {step === 1 && <WeekStep i18n={i18n} summary={props.summary} />}
        {step === 2 && <TidyStep {...props} />}
        {step === 3 && (
          <div class="review-step">
            <p class="review-muted">{i18n.t('review.goals.intro')}</p>
            {props.goals.length === 0 ? (
              <p class="review-empty">{i18n.t('review.goals.none')}</p>
            ) : (
              <ul class="review-goals">
                {props.goals.map((goal) => (
                  <GoalStep
                    key={goal.id}
                    goal={goal}
                    i18n={i18n}
                    planned={props.plannedSteps.get(goal.id) ?? 0}
                    onSetMilestone={(title) => {
                      props.onSetMilestone(goal, title);
                    }}
                    onAddStep={(title) => {
                      props.onAddStep(goal, title);
                    }}
                  />
                ))}
              </ul>
            )}
          </div>
        )}

        <div class="sheet__actions">
          {step > 1 ? (
            <button
              type="button"
              class="button button--ghost"
              onClick={() => {
                setStep(step - 1);
              }}
            >
              {i18n.t('review.back')}
            </button>
          ) : (
            <button
              type="button"
              class="button button--ghost"
              onClick={() => dialog.current?.close()}
            >
              {i18n.t('review.close')}
            </button>
          )}
          <span class="spacer" />
          {step < STEPS ? (
            <button
              type="button"
              class="button button--primary"
              onClick={() => {
                setStep(step + 1);
              }}
            >
              {i18n.t('review.next')}
            </button>
          ) : (
            <button type="button" class="button button--primary" onClick={props.onFinish}>
              {i18n.t('review.finish')}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
