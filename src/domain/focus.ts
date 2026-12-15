import type { TaskId } from './task';

/** Session lengths offered, in minutes. Short by default: the point is to start. */
export const FOCUS_MINUTES = [5, 10, 25] as const;
export const DEFAULT_FOCUS_MINUTES = 10;

/**
 * A focus session on one task. Time is kept as accumulated milliseconds plus the
 * moment the current run started, so it survives reloads; `now` is always passed in.
 */
export interface FocusSession {
  readonly taskId: TaskId;
  readonly durationMs: number;
  /** Time run before the current start. */
  readonly elapsedMs: number;
  /** Epoch ms of the current start, or null while paused. */
  readonly startedAt: number | null;
}

export const minutes = (n: number) => n * 60_000;

export function startFocus(
  taskId: TaskId,
  durationMs = minutes(DEFAULT_FOCUS_MINUTES),
): FocusSession {
  return { taskId, durationMs, elapsedMs: 0, startedAt: null };
}

export function isRunning(session: FocusSession): boolean {
  return session.startedAt !== null;
}

export function elapsed(session: FocusSession, now: number): number {
  const running = session.startedAt === null ? 0 : Math.max(0, now - session.startedAt);
  return Math.min(session.durationMs, session.elapsedMs + running);
}

export function remaining(session: FocusSession, now: number): number {
  return session.durationMs - elapsed(session, now);
}

export function isFinished(session: FocusSession, now: number): boolean {
  return remaining(session, now) <= 0;
}

/** True before the first start: the length can still be changed. */
export function isFresh(session: FocusSession): boolean {
  return session.elapsedMs === 0 && session.startedAt === null;
}

/** Starts or resumes; a finished session starts another round. */
export function play(session: FocusSession, now: number): FocusSession {
  if (isRunning(session)) return session;
  const elapsedMs = session.elapsedMs >= session.durationMs ? 0 : session.elapsedMs;
  return { ...session, elapsedMs, startedAt: now };
}

export function pause(session: FocusSession, now: number): FocusSession {
  if (!isRunning(session)) return session;
  return { ...session, elapsedMs: elapsed(session, now), startedAt: null };
}

/** Stops the clock at the end once time is up, so a reload shows it finished. */
export function settle(session: FocusSession, now: number): FocusSession {
  return isRunning(session) && isFinished(session, now)
    ? { ...session, elapsedMs: session.durationMs, startedAt: null }
    : session;
}

export function withDuration(session: FocusSession, durationMs: number): FocusSession {
  return isFresh(session) ? { ...session, durationMs } : session;
}

/** Validates a stored session (untrusted). */
export function decodeFocus(raw: unknown): FocusSession | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (typeof r.taskId !== 'string' || !num(r.durationMs) || !num(r.elapsedMs)) return null;
  if (r.startedAt !== null && !num(r.startedAt)) return null;
  return {
    taskId: r.taskId as TaskId,
    durationMs: r.durationMs as number,
    elapsedMs: r.elapsedMs as number,
    startedAt: r.startedAt as number | null,
  };
}
