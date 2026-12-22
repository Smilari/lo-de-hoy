// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import type { LocalDate } from '../../domain/date';
import { createTask, type TaskId } from '../../domain/task';
import { createTranslator } from '../../i18n';
import type { TidyItem } from '../../state/review-steps';
import { TidyStep } from './TidyStep';

afterEach(cleanup);

const item = (title: string, from: TidyItem['from']): TidyItem => ({
  task: createTask({ id: title as TaskId, title, createdAt: '2026-01-01T10:00:00Z' }),
  from,
  days: 40,
});

function setup(tidy: TidyItem[]) {
  const onDecide = vi.fn();
  const onUndoDecision = vi.fn();
  render(
    <TidyStep
      i18n={createTranslator('en')}
      today={'2026-12-27' as LocalDate}
      tidy={tidy}
      onDecide={onDecide}
      onUndoDecision={onUndoDecision}
    />,
  );
  return { onDecide, onUndoDecision };
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('asks about one task at a time and can take an answer back', () => {
  const { onDecide, onUndoDecision } = setup([item('Piano', 'later'), item('Dentist', 'later')]);
  expect(screen.queryByText('Dentist')).toBeNull();
  click('Let go');
  expect(onDecide).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Piano' }), {
    kind: 'drop',
  });
  expect(screen.getByRole('heading', { name: 'Dentist' })).toBeTruthy();
  click('Undo');
  expect(onUndoDecision).toHaveBeenCalledOnce();
  expect(screen.getByRole('heading', { name: 'Piano' })).toBeTruthy();
});

it('sets a date', () => {
  const { onDecide } = setup([item('Piano', 'later')]);
  click('Set a date');
  const input = screen.getByLabelText<HTMLInputElement>('Date for Piano');
  expect(input.value).toBe('2027-01-03');
  fireEvent.input(input, { target: { value: '2027-02-01' } });
  click('Save date');
  expect(onDecide).toHaveBeenCalledWith(expect.anything(), { kind: 'date', due: '2027-02-01' });
  expect(screen.getByText('Everything here is decided.')).toBeTruthy();
});

it('does not undo anything after keeping an overdue task', () => {
  const { onUndoDecision } = setup([item('Bill', 'overdue')]);
  click('Keep');
  click('Undo');
  expect(onUndoDecision).not.toHaveBeenCalled();
});
