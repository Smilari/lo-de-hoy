import { isLocalDate, type LocalDate } from './date';

/** Few goals at a time keep attention focused (and avoid goal conflict). */
export const ACTIVE_GOAL_LIMIT = 3;
/** Colours that tell goals apart on tasks (indexes into the UI palette). */
export const GOAL_COLORS = 4;

export type GoalId = string & { readonly __brand: 'GoalId' };

export interface Milestone {
  readonly title: string;
  readonly reachedAt: string;
  /** Local day it was reached, so progress never depends on the time zone. */
  readonly reachedOn: LocalDate;
}

export interface Goal {
  readonly id: GoalId;
  readonly title: string;
  /** Target year, or null for a long-term direction with no date. */
  readonly targetYear: number | null;
  /** The single next milestone: close, concrete, a few weeks away. */
  readonly nextMilestone: string;
  readonly why: string;
  /** Optional obstacle + if-then plan (mental contrasting with implementation intentions). */
  readonly obstacle: string;
  readonly ifThenPlan: string;
  readonly milestones: readonly Milestone[];
  readonly color: number;
  readonly achievedAt: string | null;
  readonly achievedOn: LocalDate | null;
  readonly createdAt: string;
}

export type GoalFields = Pick<
  Goal,
  'title' | 'targetYear' | 'nextMilestone' | 'why' | 'obstacle' | 'ifThenPlan' | 'color'
>;

export function isActive(goal: Goal): boolean {
  return goal.achievedAt === null;
}

export function canAddGoal(goals: readonly Goal[]): boolean {
  return goals.filter(isActive).length < ACTIVE_GOAL_LIMIT;
}

/** The first colour not used by another active goal, so goals look different. */
export function freeColor(goals: readonly Goal[]): number {
  const used = new Set(goals.filter(isActive).map((g) => g.color));
  for (let c = 0; c < GOAL_COLORS; c++) if (!used.has(c)) return c;
  return goals.length % GOAL_COLORS;
}

export function createGoal(
  input: { id: GoalId; createdAt: string; color: number } & Partial<GoalFields>,
): Goal {
  const title = (input.title ?? '').trim();
  if (!title) throw new Error('A goal needs a title');
  return {
    id: input.id,
    title,
    targetYear: input.targetYear ?? null,
    nextMilestone: (input.nextMilestone ?? '').trim(),
    why: (input.why ?? '').trim(),
    obstacle: (input.obstacle ?? '').trim(),
    ifThenPlan: (input.ifThenPlan ?? '').trim(),
    milestones: [],
    color: input.color,
    achievedAt: null,
    achievedOn: null,
    createdAt: input.createdAt,
  };
}

/** Records the current milestone as reached and clears it so the user picks the next one. */
export function reachMilestone(goal: Goal, at: string, day: LocalDate): Goal {
  const title = goal.nextMilestone.trim();
  if (!title) throw new Error('There is no milestone to reach');
  return {
    ...goal,
    milestones: [...goal.milestones, { title, reachedAt: at, reachedOn: day }],
    nextMilestone: '',
  };
}

/**
 * Takes back a reached milestone (identified by when it was reached). If no next
 * milestone is set, it becomes the next one again.
 */
export function unreachMilestone(goal: Goal, reachedAt: string): Goal {
  const milestone = goal.milestones.find((m) => m.reachedAt === reachedAt);
  if (!milestone) return goal;
  return {
    ...goal,
    milestones: goal.milestones.filter((m) => m !== milestone),
    nextMilestone: goal.nextMilestone.trim() ? goal.nextMilestone : milestone.title,
  };
}

export function achieve(goal: Goal, at: string, day: LocalDate): Goal {
  return isActive(goal) ? { ...goal, achievedAt: at, achievedOn: day } : goal;
}

export function reactivate(goal: Goal): Goal {
  return { ...goal, achievedAt: null, achievedOn: null };
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const isNullableDate = (v: unknown): v is LocalDate | null =>
  v === null || (typeof v === 'string' && isLocalDate(v));

function decodeMilestone(raw: unknown): Milestone | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const title = str(r.title).trim();
  if (!title || typeof r.reachedAt !== 'string') return null;
  const reachedOn =
    typeof r.reachedOn === 'string' && isLocalDate(r.reachedOn) ? r.reachedOn : null;
  return reachedOn ? { title, reachedAt: r.reachedAt, reachedOn } : null;
}

/** Validates stored data (untrusted) into a Goal, or null. */
export function decodeGoal(raw: unknown): Goal | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const title = str(r.title).trim();
  if (typeof r.id !== 'string' || !title || typeof r.createdAt !== 'string') return null;
  const achievedOn = r.achievedOn ?? null;
  const achievedAt = r.achievedAt ?? null;
  if (!isNullableDate(achievedOn) || (achievedAt !== null && typeof achievedAt !== 'string'))
    return null;
  const year = r.targetYear;
  return {
    id: r.id as GoalId,
    title,
    targetYear: typeof year === 'number' && Number.isInteger(year) ? year : null,
    nextMilestone: str(r.nextMilestone),
    why: str(r.why),
    obstacle: str(r.obstacle),
    ifThenPlan: str(r.ifThenPlan),
    milestones: Array.isArray(r.milestones)
      ? r.milestones.map(decodeMilestone).filter((m): m is Milestone => m !== null)
      : [],
    color:
      typeof r.color === 'number' && Number.isInteger(r.color)
        ? Math.abs(r.color) % GOAL_COLORS
        : 0,
    achievedAt,
    achievedOn: achievedAt === null ? null : achievedOn,
    createdAt: r.createdAt,
  };
}
