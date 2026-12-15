import type { ArtifactSample } from './first-steps';
import type { MilestoneProvider, MilestoneRequest } from './ports';

const LANGUAGE_NAMES: Readonly<Record<string, string>> = { en: 'English', es: 'Spanish' };
const MAX_LENGTH = 90;

/** The instruction sent to Claude. The goal's words are quoted as data. */
export function milestonePrompt(request: MilestoneRequest): string {
  const lang = LANGUAGE_NAMES[request.language] ?? 'English';
  const reached = request.reached.slice(-5).map((m) => `"${m.slice(0, 120)}"`);
  return [
    'You help someone who gets overwhelmed easily plan a personal goal.',
    `Goal: """${request.title.slice(0, 200)}"""${
      request.targetYear ? `, for ${String(request.targetYear)}` : ', with no date'
    }.`,
    request.why ? `Why they want it: """${request.why.slice(0, 400)}"""` : '',
    reached.length ? `Milestones already reached: ${reached.join(', ')}.` : '',
    'Suggest 3 alternative next milestones: concrete, verifiable achievements (it is clear when each is done), reachable in 2 to 8 weeks, at most 70 characters each. Nothing vague such as "research" without saying what.',
    `Write them in ${lang}${request.language === 'es' ? ' (neutral, using "tú" forms or infinitives)' : ''}, without numbering or explanations.`,
    'Reply with JSON only: {"milestones":["...","...","..."]}',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Reads Claude's answer (untrusted) into at most three short strings. */
export function readMilestones(answer: unknown): string[] {
  const list = (answer as { milestones?: unknown } | null)?.milestones;
  if (!Array.isArray(list)) return [];
  return list
    .filter((s): s is string => typeof s === 'string' && s.trim() !== '')
    .slice(0, 3)
    .map((s) => s.trim().slice(0, MAX_LENGTH));
}

export function createClaudeMilestones(sample: ArtifactSample): MilestoneProvider {
  return {
    async suggest(request, signal) {
      const answer = await sample.json(milestonePrompt(request), {
        modelTier: 'quick',
        ...(signal ? { signal } : {}),
      });
      const milestones = readMilestones(answer);
      if (!milestones.length) throw new Error('no usable milestones');
      return milestones;
    },
  };
}
