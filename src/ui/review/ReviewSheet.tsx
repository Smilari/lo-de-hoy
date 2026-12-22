import { useEffect, useRef, useState } from 'preact/hooks';
import type { Goal } from '../../domain/goal';
import type { RoutineStep } from '../../domain/routine';
import type { Translator } from '../../i18n';
import type { WeekSummary } from '../../state/review-steps';
import { CheckIcon } from '../icons';
import { TidyStep, type TidyStepProps } from './TidyStep';

export interface ReviewSheetProps extends TidyStepProps {
  readonly summary: WeekSummary;
  readonly goals: readonly Goal[];
  readonly plannedSteps: ReadonlyMap<string, number>;
  /** The person's own steps, ticked as they go; the sheet opens with them. */
  readonly routine: readonly RoutineStep[];
  readonly ticked: ReadonlySet<string>;
  readonly onTick: (step: RoutineStep, on: boolean) => void;
  readonly onSetMilestone: (goal: Goal, title: string) => void;
  readonly onAddStep: (goal: Goal, title: string) => void;
  readonly onFinish: () => void;
  readonly onClose: () => void;
}

const SHOWN_DONE = 6;

type Page = 'routine' | 'week' | 'tidy' | 'goals';
const TITLES = {
  routine: 'review.routine.title',
  week: 'review.week.title',
  tidy: 'review.tidy.title',
  goals: 'review.goals.title',
} as const;

function RoutineStepPage({ i18n, routine, ticked, onTick }: ReviewSheetProps) {
  return (
    <div class="review-step">
      <p class="review-muted">{i18n.t('review.routine.intro')}</p>
      <ul class="routine-checks">
        {routine.map((step) => (
          <li key={step.id}>
            <label class={`routine-check${ticked.has(step.id) ? ' is-done' : ''}`}>
              <input
                type="checkbox"
                checked={ticked.has(step.id)}
                onChange={(e) => {
                  onTick(step, e.currentTarget.checked);
                }}
              />
              <span class="check__mark" aria-hidden="true">
                {ticked.has(step.id) && <CheckIcon />}
              </span>
              <span>{step.title}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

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

/**
 * The weekly review: the person's own routine, then look back, tidy up and one step per
 * goal. Routine ticks are kept as they happen; finishing ticks the guided part.
 */
export function ReviewSheet(props: ReviewSheetProps) {
  const { i18n } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const pages: readonly Page[] = props.routine.length
    ? ['routine', 'week', 'tidy', 'goals']
    : ['week', 'tidy', 'goals'];
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<'next' | 'back'>('next');
  const goTo = (next: number) => {
    setDirection(next > step ? 'next' : 'back');
    setStep(next);
  };
  const page = pages[step - 1] ?? 'week';
  const total = pages.length;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      class="sheet review"
      aria-labelledby="review-title"
      onClose={props.onClose}
    >
      <div class="sheet__body">
        <div class="review-progress" aria-hidden="true">
          {pages.map((name, i) => (
            <span key={name} class={i < step ? 'is-on' : ''} />
          ))}
        </div>
        <p class="review-muted">{i18n.t('review.stepOf', { step, total })}</p>
        <div key={page} class={`review-page review-page--${direction}`}>
          <h2 id="review-title" class="sheet__title">
            {i18n.t(TITLES[page])}
          </h2>

          {page === 'routine' && <RoutineStepPage {...props} />}
          {page === 'week' && <WeekStep i18n={i18n} summary={props.summary} />}
          {page === 'tidy' && <TidyStep {...props} />}
          {page === 'goals' && (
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
        </div>

        <div class="sheet__actions">
          {step > 1 ? (
            <button
              type="button"
              class="button button--ghost"
              onClick={() => {
                goTo(step - 1);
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
          {step < total ? (
            <button
              type="button"
              class="button button--primary"
              onClick={() => {
                goTo(step + 1);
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
