import { describe, expect, it } from 'vitest';
import { createClaudeFirstSteps, firstStepPrompt, readSteps } from './first-steps';

describe('Claude first steps', () => {
  it('quotes the task as data and asks for the right language', () => {
    const prompt = firstStepPrompt({ title: 'Pagar el alquiler', note: '', language: 'es' });
    expect(prompt).toContain('"""Pagar el alquiler"""');
    expect(prompt).toContain('Spanish');
    expect(prompt).not.toContain('Task note');
  });

  it('keeps at most three non-empty, short steps from the answer', () => {
    expect(readSteps({ steps: [' Open the app ', '', 3, 'b', 'c', 'd'] })).toEqual([
      'Open the app',
      'b',
      'c',
    ]);
    expect(readSteps({ steps: ['x'.repeat(200)] })[0]).toHaveLength(90);
    expect(readSteps('nope')).toEqual([]);
  });

  it('rejects when Claude gives nothing usable', async () => {
    const provider = createClaudeFirstSteps({ json: () => Promise.resolve({ steps: [] }) });
    await expect(provider.suggest({ title: 'x', note: '', language: 'en' })).rejects.toThrow();
  });
});
