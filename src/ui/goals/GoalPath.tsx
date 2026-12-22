import type { Goal } from '../../domain/goal';
import { FlagIcon } from '../icons';

/** The latest milestones that fit; earlier ones become a number. */
const SHOWN = 6;

/**
 * The way so far: a filled stop per milestone reached, an open one for the next and the
 * goal at the end. Decorative, since the names are written next to it.
 */
export function GoalPath({ goal, small = false }: { goal: Goal; small?: boolean }) {
  const reached = goal.milestones.slice(-SHOWN);
  const earlier = goal.milestones.length - reached.length;
  return (
    <span class={`goal-path${small ? ' goal-path--small' : ''}`} aria-hidden="true">
      {earlier > 0 && <span class="goal-path__earlier">+{earlier}</span>}
      {reached.map((m) => (
        <span key={m.reachedAt} class="goal-path__stop is-reached" title={m.title} />
      ))}
      <span
        class={`goal-path__stop is-next${goal.nextMilestone ? '' : ' is-missing'}`}
        title={goal.nextMilestone}
      />
      <span class="goal-path__end">
        <FlagIcon />
      </span>
    </span>
  );
}
