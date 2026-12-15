import type { LocalDate } from '../date';
import type { RepeatPattern } from '../repeat';
import { en } from './en';
import { es } from './es';
import type { Grammar, Rule } from './types';

/** The result of reading a quick-capture line like "Call the dentist friday at 5pm". */
export interface ParsedCapture {
  readonly title: string;
  readonly due: LocalDate | null;
  /** "HH:MM", 24h. */
  readonly time: string | null;
  /** The user said "today": plan it for Today rather than set a due date. */
  readonly today: boolean;
  /** "every week": the task repeats, starting on `due` (today when no date was given). */
  readonly repeat: RepeatPattern | null;
}

export type CaptureLanguage = 'en' | 'es';

const GRAMMARS: Readonly<Record<CaptureLanguage, Grammar>> = { en, es };

/** Lowercases and strips accents one character at a time, so indexes stay aligned. */
export function fold(text: string): string {
  // Works per UTF-16 code unit, the same unit RegExp indexes use, so spans map back exactly.
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    out += (ch.normalize('NFD').charAt(0) || ch).toLowerCase();
  }
  return out;
}

export function parseCapture(text: string, today: LocalDate, lang: CaptureLanguage): ParsedCapture {
  const grammar = GRAMMARS[lang];
  let working = fold(text);
  const spans: [number, number][] = [];
  const found: { due?: LocalDate; time?: string; today?: boolean; repeat?: RepeatPattern } = {};

  for (const rule of grammar.rules) {
    if (rule.kind === 'repeat' && found.repeat !== undefined) continue;
    if (rule.kind === 'date' && (found.due !== undefined || found.today)) continue;
    if (rule.kind === 'time' && found.time !== undefined) continue;
    const hit = firstResolved(rule, working, today);
    if (!hit) continue;
    const { match, result } = hit;
    Object.assign(found, result);
    const start = extendOverConnector(working, match.index, grammar.connectors);
    const end = match.index + match[0].length;
    spans.push([start, end]);
    working = working.slice(0, start) + ' '.repeat(end - start) + working.slice(end);
  }

  const repeat = found.repeat ?? null;
  // A repeat starts today unless a date was given; "today" then means a due date.
  const due = found.due ?? (repeat ? today : null);
  return {
    title: removeSpans(text, spans),
    due,
    time: found.time ?? null,
    today: repeat ? false : (found.today ?? false),
    repeat,
  };
}

function firstResolved(rule: Rule, text: string, today: LocalDate) {
  rule.pattern.lastIndex = 0;
  for (let match = rule.pattern.exec(text); match; match = rule.pattern.exec(text)) {
    const result = rule.resolve(match, today);
    if (result) return { match, result };
  }
  return null;
}

function extendOverConnector(text: string, start: number, connectors: readonly string[]): number {
  const before = text.slice(0, start);
  for (const word of connectors) {
    const match = new RegExp(`(^|\\s)${word}\\s+$`, 'u').exec(before);
    if (match) return match.index + (match[1]?.length ?? 0);
  }
  return start;
}

function removeSpans(text: string, spans: readonly [number, number][]): string {
  let blanked = text;
  for (const [start, end] of spans) {
    blanked = blanked.slice(0, start) + ' '.repeat(end - start) + blanked.slice(end);
  }
  return blanked
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^[\s,.;:-]+|[\s,;:-]+$/g, '');
}
