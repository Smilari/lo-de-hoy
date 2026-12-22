import type { Goal } from '../../domain/goal';
import type { Translator } from '../../i18n';
import { GoalPath } from './GoalPath';

export interface GoalsSummaryProps {
  readonly i18n: Translator;
  /** Active goals, in the order the goals screen shows them. */
  readonly goals: readonly Goal[];
  /** Open steps planned for each goal, by goal id. */
  readonly openSteps: ReadonlyMap<string, number>;
  readonly onOpen: () => void;
}

/** Where things are heading, on the home screen: each goal and its next milestone. */
export function GoalsSummary({ i18n, goals, openSteps, onOpen }: GoalsSummaryProps) {
  if (!goals.length) return null;
  return (
    <section class="section" aria-labelledby="direction-title">
      <div class="section__head">
        <h2 id="direction-title">{i18n.t('goals.summary.title')}</h2>
      </div>
      <ul class="card direction">
        {goals.map((goal) => {
          const steps = openSteps.get(goal.id) ?? 0;
          return (
            <li key={goal.id}>
              <button
                type="button"
                class="direction__goal"
                style={{ '--goal': `var(--goal-${String(goal.color)})` }}
                onClick={onOpen}
              >
                <span class="goal-dot" aria-hidden="true" />
                <span class="direction__text">
                  <span class="direction__title">{goal.title}</span>
                  <span class={`direction__next${goal.nextMilestone ? '' : ' is-missing'}`}>
                    {goal.nextMilestone
                      ? `${i18n.t('goals.nextMilestone')}: ${goal.nextMilestone}`
                      : i18n.t('goals.noMilestone')}
                  </span>
                  {goal.milestones.length > 0 && <GoalPath goal={goal} small />}
                </span>
                {steps > 0 && (
                  <span class="direction__steps">{i18n.plural('goals.summary.steps', steps)}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
