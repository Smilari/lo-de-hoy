import { isLocalDate, parseLocalDate, type LocalDate } from '../date';
import type { Repeat, RepeatUnit } from '../repeat';
import { GOAL_COLORS, type Goal, type GoalId, type Milestone } from '../goal';
import { GUIDED_STEP, weekOf, type Review } from '../review';
import type { RoutineStep } from '../routine';
import type { Task, TaskId } from '../task';

/**
 * Importer for the previous, single-file Lo de Hoy ({ app: "Lo de Hoy", tareas,
 * objetivos, repaso }): its export files, and its stored data on first load. Goal ids
 * are kept, so tasks stay linked to their goals.
 */

export function isLegacyExport(raw: unknown): boolean {
  return typeof raw === 'object' && raw !== null && (raw as { app?: unknown }).app === 'Lo de Hoy';
}

export interface LegacyResult {
  readonly tasks: Task[];
  readonly goals: Goal[];
  readonly reviews: Review[];
  /** Its fixed review checklist, to start this version's routine with. */
  readonly routine: readonly RoutineStep[];
  /** Tasks that were let go ("soltadas") rather than done: left behind on purpose. */
  readonly droppedSkipped: number;
  readonly invalid: number;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const date = (v: unknown): LocalDate | null => (typeof v === 'string' && isLocalDate(v) ? v : null);
const time = (v: unknown): string | null =>
  typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : null;
const pad = (n: number) => String(n).padStart(2, '0');

function repeatUnit(value: string): RepeatUnit | null {
  const v = value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (v.startsWith('dia') || v.startsWith('day')) return 'day';
  if (v.startsWith('semana') || v.startsWith('week')) return 'week';
  if (v.startsWith('mes') || v.startsWith('month')) return 'month';
  if (v.startsWith('ano') || v.startsWith('anio') || v.startsWith('year')) return 'year';
  return null;
}

/**
 * Lo de Hoy kept the intended day of the month apart ("dia") because it clamped dates
 * (a task on the 31st showed on Feb 28). This version anchors on a real date with that day,
 * the latest one on or before the due date.
 */
function anchor(due: LocalDate, unit: RepeatUnit, day: unknown): LocalDate {
  if ((unit !== 'month' && unit !== 'year') || typeof day !== 'number') return due;
  const d = parseLocalDate(due);
  if (day === d.getDate() || day < 1 || day > 31) return due;
  for (let back = 0; back <= 12; back++) {
    const m = new Date(d.getFullYear(), d.getMonth() - back, 1);
    const value = `${String(m.getFullYear())}-${pad(m.getMonth() + 1)}-${pad(day)}`;
    if (isLocalDate(value) && value <= due) return value;
  }
  return due;
}

function toTask(
  raw: Record<string, unknown>,
  toDay: (iso: string) => LocalDate | null,
): Task | 'dropped' | null {
  const id = str(raw.id);
  const title = str(raw.t).trim().slice(0, 200);
  const createdAt = str(raw.creada);
  if (!id || !title || !createdAt) return null;
  const done = raw.abierta === false;
  if (done && raw.soltada === true) return 'dropped';
  const completedAt = done ? str(raw.fin) || createdAt : null;
  const due = date(raw.due);
  const unit = due ? repeatUnit(str(raw.rep)) : null;
  const repeat: Repeat | null =
    due && unit && !done ? { unit, every: 1, start: anchor(due, unit, raw.dia) } : null;
  return {
    id: id as TaskId,
    title,
    firstStep: str(raw.paso).trim(),
    note: str(raw.nota).trim(),
    due,
    time: due ? time(raw.hora) : null,
    plannedFor: date(raw.hoy),
    someday: raw.luego === true,
    decidedOn: null,
    goalId: str(raw.obj) || null,
    repeat,
    order: typeof raw.orden === 'number' && Number.isFinite(raw.orden) ? raw.orden : 0,
    createdAt,
    completedAt,
    completedOn: completedAt ? toDay(completedAt) : null,
  };
}

function toGoal(
  raw: Record<string, unknown>,
  toDay: (iso: string) => LocalDate | null,
): Goal | null {
  const id = str(raw.id);
  const title = str(raw.t).trim().slice(0, 120);
  const createdAt = str(raw.creada);
  if (!id || !title || !createdAt) return null;
  const year = Number(str(raw.cuando));
  const milestones: Milestone[] = (
    Array.isArray(raw.hitos) ? (raw.hitos as unknown[]) : []
  ).flatMap((h) => {
    const m = (typeof h === 'object' && h !== null ? h : {}) as Record<string, unknown>;
    const t = str(m.t).trim();
    const reachedAt = str(m.fin);
    const reachedOn = reachedAt ? toDay(reachedAt) : null;
    return t && reachedOn ? [{ title: t, reachedAt, reachedOn }] : [];
  });
  const achieved = raw.estado === 'logrado';
  const lastReached = milestones.at(-1)?.reachedAt ?? createdAt;
  const achievedAt = achieved ? str(raw.fin) || lastReached : null;
  return {
    id: id as GoalId,
    title,
    targetYear: Number.isInteger(year) && year > 2000 ? year : null,
    nextMilestone: str(raw.hito).trim(),
    why: str(raw.para).trim(),
    obstacle: str(raw.traba).trim(),
    ifThenPlan: str(raw.plan).trim(),
    milestones,
    color:
      typeof raw.color === 'number' && Number.isInteger(raw.color)
        ? Math.abs(raw.color) % GOAL_COLORS
        : 0,
    achievedAt,
    achievedOn: achievedAt ? toDay(achievedAt) : null,
    createdAt,
  };
}

/**
 * The previous version's review checklist, which was fixed. Its ids are kept, so the
 * weeks already ticked still match these steps.
 */
export const LEGACY_ROUTINE: readonly RoutineStep[] = [
  { id: 'mail', title: 'Vaciar el mail', order: 1 },
  { id: 'limpieza', title: 'Limpieza', order: 2 },
  { id: 'finanzas', title: 'Revisar finanzas', order: 3 },
];

/** Its guided checklist items ("tareas", "rumbo") are this version's guided part. */
const GUIDED_KEYS = new Set(['tareas', 'rumbo']);

/** Reviews were kept by day with a checklist; any ticked item counts as a review that week. */
function toReviews(raw: unknown): Review[] {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return [];
  const byWeek = new Map<LocalDate, Review>();
  for (const [day, items] of Object.entries(raw as Record<string, unknown>)) {
    if (!isLocalDate(day) || typeof items !== 'object' || items === null) continue;
    const keys = Object.entries(items as Record<string, unknown>)
      .filter(([key, value]) => value === true && key !== 'saltado')
      .map(([key]) => (GUIDED_KEYS.has(key) ? GUIDED_STEP : key));
    if (!keys.length) continue;
    const week = weekOf(day);
    const ticked = [...new Set([...(byWeek.get(week)?.ticked ?? []), ...keys])];
    const first = byWeek.get(week) ?? { id: week, doneAt: `${day}T12:00:00.000Z`, doneOn: day };
    byWeek.set(week, { ...first, ticked });
  }
  return [...byWeek.values()];
}

/**
 * Converts an export of the previous version into tasks, goals, reviews and a routine. `toDay` turns a timestamp into the user's
 * local day; it is passed in so this stays independent of the time zone.
 */
export function readLegacy(raw: unknown, toDay: (iso: string) => LocalDate | null): LegacyResult {
  const r = raw as { tareas?: unknown; objetivos?: unknown; repaso?: unknown };
  const list = r.tareas;
  const tasks: Task[] = [];
  let droppedSkipped = 0;
  let invalid = 0;
  const goals = (Array.isArray(r.objetivos) ? (r.objetivos as unknown[]) : []).flatMap((g) => {
    const goal =
      typeof g === 'object' && g !== null ? toGoal(g as Record<string, unknown>, toDay) : null;
    if (!goal) invalid++;
    return goal ? [goal] : [];
  });
  const reviews = toReviews(r.repaso);
  if (!Array.isArray(list))
    return { tasks, goals, reviews, routine: LEGACY_ROUTINE, droppedSkipped, invalid };
  for (const item of list) {
    const result =
      typeof item === 'object' && item !== null
        ? toTask(item as Record<string, unknown>, toDay)
        : null;
    if (result === 'dropped') droppedSkipped++;
    else if (result) tasks.push(result);
    else invalid++;
  }
  return { tasks, goals, reviews, routine: LEGACY_ROUTINE, droppedSkipped, invalid };
}
