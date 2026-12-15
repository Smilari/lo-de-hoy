import { describe, expect, it } from 'vitest';
import { hintKind } from './first-steps';

describe('hintKind', () => {
  it('guesses the kind of task from its words', () => {
    expect(hintKind('Call the dentist', 'en')).toBe('call');
    expect(hintKind('Pay rent', 'en')).toBe('pay');
    expect(hintKind('Organize the garage', 'en')).toBe('tidy');
    expect(hintKind('Sacar turno con el médico', 'es')).toBe('book');
    expect(hintKind('Pagar la cuota del gimnasio', 'es')).toBe('pay');
    expect(hintKind('Contestar el mail de Ana', 'es')).toBe('message');
  });

  it('falls back to generic hints', () => {
    expect(hintKind('Think about the future', 'en')).toBe('generic');
    expect(hintKind('', 'es')).toBe('generic');
  });

  it('matches whole words from their start only', () => {
    expect(hintKind('Recall what happened', 'en')).toBe('generic');
  });
});
