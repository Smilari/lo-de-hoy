import type { FirstStepProvider, FirstStepRequest } from './ports';

/** The part of the Claude artifact `sample` capability the app uses. */
export interface ArtifactSample {
  json(
    input: string,
    options?: { modelTier?: 'quick' | 'default' | 'complex'; signal?: AbortSignal },
  ): Promise<unknown>;
}

const LANGUAGE_NAMES: Readonly<Record<string, string>> = { en: 'English', es: 'Spanish' };
const MAX_LENGTH = 90;

/** The instruction sent to Claude. The task's words are quoted as data. */
export function firstStepPrompt({ title, note, language }: FirstStepRequest): string {
  const lang = LANGUAGE_NAMES[language] ?? 'English';
  return [
    'You help someone who gets overwhelmed easily start a task.',
    `Task: """${title.slice(0, 200)}"""`,
    note ? `Task note: """${note.slice(0, 600)}"""` : '',
    'Suggest 3 alternative first steps. Each must be concrete and tiny, doable in under 10 minutes, start with a verb, and be at most 70 characters.',
    `Write them in ${lang}${language === 'es' ? ' (neutral, using "tú" forms or infinitives)' : ''}, without numbering or explanations.`,
    'Reply with JSON only: {"steps":["...","...","..."]}',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Reads Claude's answer (untrusted) into at most three short strings. */
export function readSteps(answer: unknown): string[] {
  const steps = (answer as { steps?: unknown } | null)?.steps;
  if (!Array.isArray(steps)) return [];
  return steps
    .filter((s): s is string => typeof s === 'string' && s.trim() !== '')
    .slice(0, 3)
    .map((s) => s.trim().slice(0, MAX_LENGTH));
}

export function createClaudeFirstSteps(sample: ArtifactSample): FirstStepProvider {
  return {
    async suggest(request, signal) {
      const answer = await sample.json(firstStepPrompt(request), {
        modelTier: 'quick',
        ...(signal ? { signal } : {}),
      });
      const steps = readSteps(answer);
      if (!steps.length) throw new Error('no usable steps');
      return steps;
    },
  };
}
