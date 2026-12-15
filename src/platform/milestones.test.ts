import { describe, expect, it } from 'vitest';
import { createClaudeMilestones, milestonePrompt, readMilestones } from './milestones';

const request = {
  title: 'Mudarme solo',
  targetYear: 2027,
  why: '',
  reached: ['Armar un presupuesto'],
  language: 'es',
};

describe('Claude milestones', () => {
  it('quotes the goal as data, with its year, what was reached and the language', () => {
    const prompt = milestonePrompt(request);
    expect(prompt).toContain('"""Mudarme solo""", for 2027');
    expect(prompt).toContain('"Armar un presupuesto"');
    expect(prompt).toContain('Spanish');
    expect(prompt).not.toContain('Why they want it');
    expect(milestonePrompt({ ...request, targetYear: null })).toContain('with no date');
  });

  it('keeps at most three non-empty, short milestones', () => {
    expect(readMilestones({ milestones: [' Save a deposit ', '', 'b', 'c', 'd'] })).toEqual([
      'Save a deposit',
      'b',
      'c',
    ]);
    expect(readMilestones({ steps: ['x'] })).toEqual([]);
  });

  it('rejects when Claude gives nothing usable', async () => {
    const provider = createClaudeMilestones({ json: () => Promise.resolve({}) });
    await expect(provider.suggest(request)).rejects.toThrow();
  });
});
