/**
 * Optional platform features. Each is provided by an adapter where the platform has it,
 * and is `null` elsewhere: the UI hides the matching control.
 */

export type Unsubscribe = () => void;

/** Why dictation stopped, when it was not the user stopping it. */
export type DictationProblem = 'denied' | 'unavailable' | 'failed';

export interface DictationEvents {
  /** A live guess for the phrase being spoken; replaces the previous guess. */
  readonly partial: (text: string) => void;
  /** A settled piece of text to append (may start with a space). */
  readonly final: (text: string) => void;
  readonly state: (listening: boolean, problem?: DictationProblem) => void;
}

export interface Dictation {
  /** Call straight from the user's click or key press; nothing awaited before it. */
  start(language: string): Promise<void>;
  stop(): Promise<void>;
  subscribe(events: DictationEvents): Unsubscribe;
}

export interface FirstStepRequest {
  readonly title: string;
  readonly note: string;
  /** Language for the answer, e.g. "en" or "es". */
  readonly language: string;
}

/** Suggests a few tiny first actions for a task. Rejects when it cannot answer. */
export interface FirstStepProvider {
  suggest(request: FirstStepRequest, signal?: AbortSignal): Promise<string[]>;
}

export interface MilestoneRequest {
  readonly title: string;
  readonly targetYear: number | null;
  readonly why: string;
  /** Milestones already reached, oldest first. */
  readonly reached: readonly string[];
  readonly language: string;
}

/** Suggests a few possible next milestones for a goal. Rejects when it cannot answer. */
export interface MilestoneProvider {
  suggest(request: MilestoneRequest, signal?: AbortSignal): Promise<string[]>;
}

export type SoundName = 'check' | 'uncheck' | 'add' | 'milestone' | 'chime';

/** Short, soft feedback sounds. Silent where audio cannot play. */
export interface Sound {
  play(name: SoundName): void;
  setEnabled(on: boolean): void;
}
