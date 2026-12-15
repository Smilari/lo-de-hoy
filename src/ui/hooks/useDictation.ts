import { useEffect, useRef, useState } from 'preact/hooks';
import type { Dictation } from '../../platform/ports';

export interface DictationControl {
  /** False when there is no dictation here, or the user turned it down. */
  readonly available: boolean;
  readonly listening: boolean;
  /** Starts (keeping `current` text before the spoken words) or stops. */
  readonly toggle: (current: string) => void;
}

/**
 * Dictation into a text field: spoken words are appended to what was there when it
 * started, with the live guess shown at the end until it settles.
 */
/** Joins spoken text onto what came before, with exactly one space between. */
export function joinSpoken(before: string, spoken: string): string {
  if (!before) return spoken.trimStart();
  return before.endsWith(' ') ? before + spoken.trimStart() : before + spoken;
}

export function useDictation(
  dictation: Dictation | null,
  language: string,
  setText: (text: string) => void,
): DictationControl {
  const [listening, setListening] = useState(false);
  const [refused, setRefused] = useState(false);
  const base = useRef('');
  const write = useRef(setText);
  useEffect(() => {
    write.current = setText;
  }, [setText]);

  useEffect(() => {
    if (!dictation) return;
    return dictation.subscribe({
      partial: (text) => {
        write.current(joinSpoken(base.current, text));
      },
      final: (text) => {
        base.current = joinSpoken(base.current, text);
        write.current(base.current);
      },
      state: (on, problem) => {
        setListening(on);
        if (problem === 'denied' || problem === 'unavailable') setRefused(true);
      },
    });
  }, [dictation]);

  const toggle = (current: string) => {
    if (!dictation) return;
    if (listening) {
      void dictation.stop();
      return;
    }
    base.current = current.trim() ? `${current.trim()} ` : '';
    // Started synchronously from the click, as the platform requires.
    dictation.start(language).catch((e: unknown) => {
      const code = (e as { code?: unknown } | null)?.code;
      if (code === 'not_granted' || code === 'unavailable') setRefused(true);
    });
  };

  return { available: dictation !== null && !refused, listening, toggle };
}
