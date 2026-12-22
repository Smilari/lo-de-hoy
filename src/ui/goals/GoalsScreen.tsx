import { useState } from 'preact/hooks';
import type { LocalDate } from '../../domain/date';
import type { Goal } from '../../domain/goal';
import type { Task } from '../../domain/task';
import type { Translator } from '../../i18n';
import { BackIcon, CheckIcon, ChevronIcon, PlusIcon } from '../icons';
import { GoalPath } from './GoalPath';
import { TaskRow } from '../tasks/TaskRow';

export interface GoalsScreenProps {
  readonly i18n: Translator;
  readonly today: LocalDate;
  readonly active: readonly Goal[];
  readonly achieved: readonly Goal[];
  /** Open tasks linked to each goal, in display order. */
  readonly steps: ReadonlyMap<string, readonly Task[]>;
  readonly canAdd: boolean;
  readonly onBack: () => void;
  readonly onReview: () => void;
  readonly onNew: () => void;
  readonly onEdit: (goal: Goal) => void;
  readonly onReachMilestone: (goal: Goal) => void;
  readonly onUnreachMilestone: (goal: Goal, reachedAt: string) => void;
  readonly onAddStep: (goal: Goal, title: string) => void;
  readonly onReactivate: (goal: Goal) => void;
  readonly onToggleTask: (task: Task) => void;
  readonly onOpenTask: (task: Task) => void;
}

function StepCapture({
  goal,
  i18n,
  onAdd,
}: {
  goal: Goal;
  i18n: Translator;
  onAdd: (title: string) => void;
}) {
  const [text, setText] = useState('');
  return (
    <form
      class="step-capture"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onAdd(text.trim());
        setText('');
      }}
    >
      <input
        value={text}
        maxLength={200}
        placeholder={i18n.t('goals.addStep')}
        aria-label={i18n.t('goals.addStepLabel', { title: goal.title })}
        onInput={(e) => {
          setText(e.currentTarget.value);
        }}
      />
      <button type="submit" class="icon-button" aria-label={i18n.t('goals.addStep')}>
        <PlusIcon />
      </button>
    </form>
  );
}

/** The milestones already reached, each of which can be taken back after a confirmation. */
function ReachedMilestones({
  goal,
  i18n,
  onUnreach,
}: {
  goal: Goal;
  i18n: Translator;
  onUnreach: (reachedAt: string) => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  return (
    <details class="reached">
      <summary class="milestone__count">
        {i18n.plural('goals.milestones', goal.milestones.length)}
      </summary>
      <ul class="reached__list">
        {goal.milestones.map((m) => (
          <li key={m.reachedAt} class="reached__item">
            <div class="reached__row">
              <span class="reached__title">
                <CheckIcon /> {m.title}
              </span>
              {confirming !== m.reachedAt && (
                <button
                  type="button"
                  class="button button--ghost button--small"
                  aria-label={i18n.t('goals.unreachLabel', { title: m.title })}
                  onClick={() => {
                    setConfirming(m.reachedAt);
                  }}
                >
                  {i18n.t('goals.unreach')}
                </button>
              )}
            </div>
            {confirming === m.reachedAt && (
              <div class="reached__confirm" role="group">
                <p>{i18n.t('goals.unreachConfirm')}</p>
                <div class="reached__actions">
                  <button
                    type="button"
                    class="button button--secondary button--small"
                    onClick={() => {
                      setConfirming(null);
                      onUnreach(m.reachedAt);
                    }}
                  >
                    {i18n.t('goals.unreachYes')}
                  </button>
                  <button
                    type="button"
                    class="button button--ghost button--small"
                    onClick={() => {
                      setConfirming(null);
                    }}
                  >
                    {i18n.t('goals.unreachKeep')}
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

function GoalCard(props: GoalsScreenProps & { goal: Goal }) {
  const { goal, i18n, today } = props;
  const steps = props.steps.get(goal.id) ?? [];
  return (
    <article class="goal-card" style={{ '--goal': `var(--goal-${String(goal.color)})` }}>
      <header class="goal-card__head">
        <span class="goal-dot" aria-hidden="true" />
        <button
          type="button"
          class="goal-card__title"
          aria-label={`${i18n.t('goals.edit')}: ${goal.title}`}
          onClick={() => {
            props.onEdit(goal);
          }}
        >
          <h2>{goal.title}</h2>
          <span class="goal-card__year">{goal.targetYear ?? i18n.t('goals.noDate')}</span>
        </button>
      </header>
      {goal.why && <p class="goal-card__why">{goal.why}</p>}

      <GoalPath goal={goal} />

      <div class="milestone">
        <span class="milestone__label">{i18n.t('goals.nextMilestone')}</span>
        {goal.nextMilestone ? (
          <div class="milestone__row">
            <span class="milestone__title">{goal.nextMilestone}</span>
            <button
              type="button"
              class="button button--secondary button--small"
              aria-label={i18n.t('goals.reachedLabel', { title: goal.nextMilestone })}
              onClick={() => {
                props.onReachMilestone(goal);
              }}
            >
              <CheckIcon /> {i18n.t('goals.reached')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            class="milestone__empty"
            onClick={() => {
              props.onEdit(goal);
            }}
          >
            {i18n.t('goals.noMilestone')}
          </button>
        )}
        {goal.milestones.length > 0 && (
          <ReachedMilestones
            goal={goal}
            i18n={i18n}
            onUnreach={(reachedAt) => {
              props.onUnreachMilestone(goal, reachedAt);
            }}
          />
        )}
      </div>

      <div class="goal-card__steps">
        <h3>{i18n.t('goals.steps')}</h3>
        {steps.length > 0 ? (
          <ul class="task-list">
            {steps.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                today={today}
                i18n={i18n}
                onToggle={props.onToggleTask}
                onOpen={props.onOpenTask}
              />
            ))}
          </ul>
        ) : (
          <p class="empty empty--small">{i18n.t('goals.noSteps')}</p>
        )}
        <StepCapture
          goal={goal}
          i18n={i18n}
          onAdd={(title) => {
            props.onAddStep(goal, title);
          }}
        />
      </div>
    </article>
  );
}

/** All goals on their own screen: each with its next milestone and the steps toward it. */
export function GoalsScreen(props: GoalsScreenProps) {
  const { i18n } = props;
  return (
    <div class="goals-screen">
      <header class="screen-head">
        <button
          type="button"
          class="icon-button"
          aria-label={i18n.t('goals.back')}
          onClick={props.onBack}
        >
          <BackIcon />
        </button>
        <div>
          <h1>{i18n.t('goals.title')}</h1>
          <p class="screen-head__intro">{i18n.t('goals.intro')}</p>
        </div>
      </header>

      {props.active.length === 0 && <p class="goals-empty">{i18n.t('goals.empty')}</p>}
      <div class="goal-grid">
        {props.active.map((goal) => (
          <GoalCard key={goal.id} {...props} goal={goal} />
        ))}
      </div>

      <div class="goals-add">
        <button
          type="button"
          class="button button--primary"
          disabled={!props.canAdd}
          onClick={props.onNew}
        >
          <PlusIcon /> {i18n.t('goals.add')}
        </button>
        {!props.canAdd && <p class="data__note">{i18n.t('goals.full')}</p>}
      </div>

      <section class="review-entry">
        <button type="button" class="button button--secondary" onClick={props.onReview}>
          {i18n.t('review.open')}
        </button>
      </section>

      {props.achieved.length > 0 && (
        <details class="card later">
          <summary>
            <span>
              {i18n.t('goals.achieved')} <span class="later__count">· {props.achieved.length}</span>
            </span>
            <ChevronIcon />
          </summary>
          <ul class="achieved-list">
            {props.achieved.map((goal) => (
              <li key={goal.id}>
                <span class="achieved-list__title">{goal.title}</span>
                {goal.achievedOn && (
                  <span class="achieved-list__date">
                    {i18n.t('goals.achievedOn', {
                      date: i18n.date(new Date(`${goal.achievedOn}T12:00:00`), {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      }),
                    })}
                  </span>
                )}
                <button
                  type="button"
                  class="button button--ghost button--small"
                  disabled={!props.canAdd}
                  onClick={() => {
                    props.onReactivate(goal);
                  }}
                >
                  {i18n.t('goals.reactivate')}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
