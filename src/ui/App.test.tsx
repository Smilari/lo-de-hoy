// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Goal } from '../domain/goal';
import type { Review } from '../domain/review';
import type { RoutineStep } from '../domain/routine';
import type { Task } from '../domain/task';
import type {
  Dictation,
  DictationEvents,
  FirstStepProvider,
  MilestoneProvider,
  Sound,
} from '../platform/ports';
import { createMemoryRepository } from '../storage/memory';
import { App, type Settings } from './App';

// jsdom has no <dialog> behaviour.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

// Storage answers asynchronously, outside act(); let Preact flush the effects it
// schedules after paint before unmounting, so none runs after jsdom is torn down.
const silent: Sound = {
  play: () => undefined,
  setEnabled: () => undefined,
};

afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 50));
  cleanup();
  // Screens are hash routes: start every test at home.
  location.hash = '';
});

// Wednesday, 10:00 local time.
const NOW = new Date(2026, 11, 9, 10, 0);

function setup(
  settings: Settings = {
    locale: 'en',
    theme: 'system',
    reviewDay: 0,
    sound: true,
  },
  dictation: Dictation | null = null,
  firstSteps: FirstStepProvider | null = null,
  milestones: MilestoneProvider | null = null,
) {
  const repo = createMemoryRepository<Task>();
  const onSettingsChange = vi.fn();
  const store = new Map<string, unknown>();
  let id = 0;
  render(
    <App
      repos={{
        tasks: repo,
        goals: createMemoryRepository<Goal>(),
        reviews: createMemoryRepository<Review>(),
        routine: createMemoryRepository<RoutineStep>(),
      }}
      storage="browser"
      saveFile={null}
      dictation={dictation}
      dictationExpected={false}
      sound={silent}
      firstSteps={firstSteps}
      milestones={milestones}
      local={{
        get: (key: string) => store.get(key),
        set: (key: string, value: unknown) => store.set(key, value),
      }}
      locales={['en', 'es']}
      initialSettings={settings}
      onSettingsChange={onSettingsChange}
      now={() => NOW}
      newId={() => `t${String(++id)}`}
    />,
  );
  return { repo, onSettingsChange };
}

function closest(element: HTMLElement, selector: string): HTMLElement {
  const found = element.closest<HTMLElement>(selector);
  if (!found) throw new Error(`No ${selector} around the element`);
  return found;
}

/** Text inside the task lists (the suggestion card repeats titles). */
const inList = (text: string) =>
  screen.getAllByText(text).find((el) => el.closest('.task-row')) ?? null;

function capture(text: string) {
  const input = screen.getByLabelText('New task');
  fireEvent.input(input, { target: { value: text } });
  fireEvent.submit(closest(input, 'form'));
}

describe('App', () => {
  it('captures a task, reading the date from the text', async () => {
    const { repo } = setup();
    capture('water the plants tomorrow');
    expect(inList('water the plants')).toBeTruthy();
    expect(screen.getByText('Tomorrow')).toBeTruthy();
    await waitFor(async () => {
      const [task] = await repo.list();
      expect(task?.due).toBe('2026-12-10');
    });
  });

  it('plans "today" captures for Today and completes them with undo', async () => {
    const { repo } = setup();
    capture('call the bank today');
    const today = closest(screen.getByRole('heading', { name: 'Today' }), 'section');
    fireEvent.click(within(today).getByRole('button', { name: 'Complete: call the bank' }));
    expect(screen.getByText('1 of 1 done')).toBeTruthy();
    await waitFor(async () => {
      expect((await repo.list())[0]?.completedAt).not.toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect((await repo.list())[0]?.completedAt).toBeNull();
    });
    expect(screen.getByText('0 of 1 done')).toBeTruthy();
  });

  it('brings a repeating task back after completing it', async () => {
    const { repo } = setup();
    capture('stretch every day');
    const today = closest(screen.getByRole('heading', { name: 'Today' }), 'section');
    fireEvent.click(within(today).getByRole('button', { name: 'Complete: stretch' }));
    expect(screen.getByText('Nice. Next one: Tomorrow.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Complete: stretch' })).toBeTruthy();
    expect(screen.getByLabelText('Every day')).toBeTruthy();
    await waitFor(async () => {
      expect(await repo.list()).toHaveLength(2);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect(await repo.list()).toHaveLength(1);
    });
  });

  it('takes a task due today out of Today by moving it to tomorrow', () => {
    setup();
    capture('stretch every day');
    fireEvent.click(screen.getByRole('button', { name: 'Edit: stretch' }));
    fireEvent.click(screen.getByRole('button', { name: 'Not today' }));
    expect(screen.getByText('Moved to tomorrow.')).toBeTruthy();
    const week = closest(screen.getByRole('heading', { name: 'This week' }), 'section');
    expect(within(week).getByText('stretch')).toBeTruthy();
    expect(within(week).getByText('Tomorrow')).toBeTruthy();
  });

  it('sets a repeat from the editor, starting today when there is no date', async () => {
    const { repo } = setup();
    capture('review budget');
    fireEvent.click(screen.getByRole('button', { name: 'Edit: review budget' }));
    fireEvent.change(screen.getByLabelText('Repeats'), { target: { value: 'week' } });
    fireEvent.input(screen.getByLabelText(/^Every/), { target: { value: '2' } });
    fireEvent.submit(closest(screen.getByLabelText('Task'), 'form'));
    await waitFor(async () => {
      const [task] = await repo.list();
      expect(task?.due).toBe('2026-12-09');
      expect(task?.repeat).toEqual({ unit: 'week', every: 2, start: '2026-12-09' });
    });
  });

  it('edits and deletes a task from the editor', async () => {
    const { repo } = setup();
    capture('buy bread');
    fireEvent.click(screen.getByRole('button', { name: 'Edit: buy bread' }));
    fireEvent.input(screen.getByLabelText('Task'), { target: { value: 'buy sourdough' } });
    fireEvent.submit(closest(screen.getByLabelText('Task'), 'form'));
    expect(inList('buy sourdough')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Edit: buy sourdough' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.queryAllByText('buy sourdough')).toHaveLength(0);
    await waitFor(async () => {
      expect(await repo.list()).toHaveLength(0);
    });
  });

  it('imports an export from the previous app after showing what it will add', async () => {
    const { repo } = setup();
    const file = new File(
      [
        JSON.stringify({
          app: 'Lo de Hoy',
          objetivos: [{ id: 'o1', t: 'Move out', creada: '2026-12-01T10:00:00Z', hito: 'Budget' }],
          tareas: [
            {
              id: 'x1',
              t: 'Pay rent',
              creada: '2026-12-01T10:00:00Z',
              abierta: true,
              due: '2026-12-10',
            },
            {
              id: 'x2',
              t: 'Old one',
              creada: '2026-12-01T10:00:00Z',
              abierta: false,
              fin: '2026-12-02T10:00:00Z',
            },
            {
              id: 'x3',
              t: 'Let go',
              creada: '2026-12-01T10:00:00Z',
              abierta: false,
              soltada: true,
            },
          ],
        }),
      ],
      'lo-de-hoy.json',
      { type: 'application/json' },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.change(screen.getByLabelText('Import tasks'), { target: { files: [file] } });
    expect(await screen.findByText('2 tasks to add. 1 open, 1 done.')).toBeTruthy();
    expect(screen.getByText('1 task you let go stays out.')).toBeTruthy();
    expect(screen.getByText('1 goal to add.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    expect(screen.getByText('Imported 2 tasks. Imported 1 goal.')).toBeTruthy();
    expect(inList('Pay rent')).toBeTruthy();
    await waitFor(async () => {
      expect(await repo.list()).toHaveLength(2);
    });
  });

  it('focuses on a Today task and completes it from the timer', async () => {
    const { repo } = setup();
    capture('write the report today');
    fireEvent.click(screen.getByRole('button', { name: 'Focus on: write the report' }));
    expect(screen.getByText('10:00')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('25 min'));
    expect(screen.getByText('25:00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mark done' }));
    await waitFor(async () => {
      expect((await repo.list())[0]?.completedAt).not.toBeNull();
    });
    expect(screen.queryByRole('timer')).toBeNull();
  });

  it('suggests a task for Today and offers another', () => {
    setup();
    capture('call the bank');
    capture('pay rent tomorrow');
    const card = screen.getByRole('complementary', { name: 'Suggestion' });
    expect(within(card).getByText('pay rent')).toBeTruthy();
    expect(within(card).getByText('Due tomorrow')).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Another' }));
    expect(within(card).getByText('call the bank')).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Add to Today' }));
    const today = closest(screen.getByRole('heading', { name: 'Today' }), 'section');
    expect(within(today).getAllByText('call the bank').length).toBeGreaterThan(0);
    expect(screen.getByText('Moved to Today.')).toBeTruthy();
  });

  it('dictates into the capture field, after what was typed', () => {
    let events: DictationEvents | null = null;
    const start = vi.fn(() => Promise.resolve());
    const dictation: Dictation = {
      start,
      stop: () => Promise.resolve(),
      subscribe: (e) => {
        events = e;
        return () => undefined;
      },
    };
    setup(
      {
        locale: 'en',
        theme: 'system',
        reviewDay: 0,
        sound: true,
      },
      dictation,
    );
    const input = screen.getByLabelText('New task');
    fireEvent.input(input, { target: { value: 'call' } });
    fireEvent.click(screen.getByRole('button', { name: 'Dictate' }));
    expect(start).toHaveBeenCalledWith('en');
    void act(() => {
      events?.state(true);
      events?.partial('mom tom');
    });
    expect((input as HTMLInputElement).value).toBe('call mom tom');
    void act(() => {
      events?.final(' mom tomorrow');
      events?.state(false);
    });
    expect((input as HTMLInputElement).value).toBe('call mom tomorrow');
    expect(screen.getByText('Tomorrow')).toBeTruthy();
  });

  it('hides the mic when dictation is refused', () => {
    let events: DictationEvents | null = null;
    const dictation: Dictation = {
      start: () => Promise.resolve(),
      stop: () => Promise.resolve(),
      subscribe: (e) => {
        events = e;
        return () => undefined;
      },
    };
    setup(
      {
        locale: 'en',
        theme: 'system',
        reviewDay: 0,
        sound: true,
      },
      dictation,
    );
    void act(() => {
      events?.state(false, 'denied');
    });
    expect(screen.queryByRole('button', { name: 'Dictate' })).toBeNull();
  });

  it('suggests first steps from built-in hints when Claude is not there', () => {
    setup();
    capture('call the dentist');
    fireEvent.click(screen.getByRole('button', { name: 'Edit: call the dentist' }));
    fireEvent.click(screen.getByRole('button', { name: 'Suggest' }));
    fireEvent.click(screen.getByRole('button', { name: 'Find the number and keep it at hand' }));
    expect(screen.getByLabelText<HTMLInputElement>('First step').value).toBe(
      'Find the number and keep it at hand',
    );
  });

  it('asks Claude for first steps and falls back to hints if it fails', async () => {
    const suggest = vi
      .fn<FirstStepProvider['suggest']>()
      .mockResolvedValueOnce(['Open the bank app now'])
      .mockRejectedValueOnce(Object.assign(new Error('busy'), { code: 'rate_limited' }));
    setup(
      {
        locale: 'en',
        theme: 'system',
        reviewDay: 0,
        sound: true,
      },
      null,
      { suggest },
    );
    capture('pay rent');
    fireEvent.click(screen.getByRole('button', { name: 'Edit: pay rent' }));
    fireEvent.click(screen.getByRole('button', { name: 'Suggest' }));
    expect(await screen.findByRole('button', { name: 'Open the bank app now' })).toBeTruthy();
    expect(suggest).toHaveBeenCalledWith(
      { title: 'pay rent', note: '', language: 'en' },
      expect.any(AbortSignal),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Suggest' }));
    expect(
      await screen.findByText("Claude couldn't answer now. Here are some ideas:"),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open the bank app' })).toBeTruthy();
  });

  it('keeps completed tasks in a week strip where they can be reopened', async () => {
    const { repo } = setup();
    capture('water the plants');
    fireEvent.click(screen.getByRole('button', { name: 'Complete: water the plants' }));
    const done = closest(screen.getByRole('heading', { name: 'Done' }), 'section');
    fireEvent.click(within(done).getByRole('button', { name: 'Wednesday, December 9: 1 done' }));
    expect(within(done).getByRole('heading', { name: 'Today' })).toBeTruthy();
    fireEvent.click(
      within(done).getByRole('button', { name: 'Mark as not done: water the plants' }),
    );
    await waitFor(async () => {
      expect((await repo.list())[0]?.completedAt).toBeNull();
    });
    expect(screen.queryByText('Done')).toBeNull();
  });

  it('finds a done task by its words', () => {
    setup();
    for (const title of ['call the dentist', 'water the plants']) {
      capture(title);
      fireEvent.click(screen.getByRole('button', { name: `Complete: ${title}` }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Search done tasks' }));
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'DENTIST' } });
    expect(screen.getByRole('button', { name: 'Edit: call the dentist' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit: water the plants' })).toBeNull();
  });

  it('offers quick actions on a task with a right click', async () => {
    const { repo } = setup();
    capture('call the bank');
    const row = () => screen.getByRole('button', { name: 'Edit: call the bank' });
    fireEvent.contextMenu(row());
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.contextMenu(row());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Do today' }));
    expect(screen.getByText('Moved to Today.')).toBeTruthy();
    // A date takes it out of Today, where it was picked by hand.
    fireEvent.contextMenu(row());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Monday' }));
    await waitFor(async () => {
      expect((await repo.list())[0]).toMatchObject({ due: '2026-12-14', plannedFor: null });
    });
    fireEvent.contextMenu(row());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(screen.queryByRole('button', { name: 'Edit: call the bank' })).toBeNull();
  });

  it('keeps the weekly review one tap away before its day', () => {
    setup();
    const link = screen.getByRole('button', { name: /Weekly review/ });
    expect(link.textContent).toContain('On Sunday');
    fireEvent.click(link);
    expect(screen.getByRole('heading', { name: 'Your week' })).toBeTruthy();
  });

  it('works a task from the keyboard and lists the shortcuts', async () => {
    const { repo } = setup();
    capture('first');
    capture('second');
    const row = (title: string) =>
      closest(screen.getByRole('button', { name: `Edit: ${title}` }), '.task-row');

    fireEvent.keyDown(document.body, { key: 'j' });
    await waitFor(() => {
      expect(document.activeElement?.closest('.task-row')).toBe(row('second'));
    });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'h' });
    expect(screen.getByText('Moved to Today.')).toBeTruthy();
    fireEvent.keyDown(row('second'), { key: 'x' });
    await waitFor(async () => {
      expect((await repo.list()).find((t) => t.title === 'second')?.completedAt).not.toBeNull();
    });
    fireEvent.keyDown(document.body, { key: 'z' });
    await waitFor(async () => {
      expect((await repo.list()).find((t) => t.title === 'second')?.completedAt).toBeNull();
    });
    fireEvent.keyDown(row('first'), { key: 'Delete' });
    expect(screen.getByText('Task deleted.')).toBeTruthy();

    fireEvent.keyDown(document.body, { key: '?' });
    expect(screen.getByRole('heading', { name: 'Shortcuts and gestures' })).toBeTruthy();
  });

  it('opens a new goal with O', () => {
    setup();
    fireEvent.keyDown(document.body, { key: 'o' });
    expect(screen.getByRole('heading', { name: 'Goals' })).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('suggests milestones with Claude when editing a goal', async () => {
    const suggest = vi.fn(() => Promise.resolve(['Save the deposit', 'Visit three flats']));
    setup(undefined, null, null, { suggest });
    fireEvent.keyDown(document.body, { key: 'o' });
    fireEvent.input(screen.getByLabelText('Goal'), { target: { value: 'Move out' } });
    fireEvent.click(screen.getByRole('button', { name: 'Suggest milestones' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Visit three flats' }));
    expect(screen.getByLabelText<HTMLInputElement>('Next milestone').value).toBe(
      'Visit three flats',
    );
    expect(suggest).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Move out', language: 'en', reached: [] }),
      expect.anything(),
    );
  });

  it('creates a goal, adds a step and reaches its milestone', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Goals' }));
    expect(screen.getByText('A goal gives your tasks a direction. Start with one.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'New goal' }));
    fireEvent.input(screen.getByLabelText('Goal'), { target: { value: 'Move out' } });
    fireEvent.input(screen.getByLabelText('Next milestone'), { target: { value: 'Budget ready' } });
    fireEvent.submit(closest(screen.getByLabelText('Goal'), 'form'));
    expect(screen.getByText('Goal added.')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Move out' })).toBeTruthy();

    fireEvent.input(screen.getByLabelText('New step for Move out'), {
      target: { value: 'List monthly costs' },
    });
    fireEvent.submit(closest(screen.getByLabelText('New step for Move out'), 'form'));
    expect(inList('List monthly costs')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Mark the milestone as reached: Budget ready' }),
    );
    expect(screen.getByText('1 milestone reached')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pick the next milestone' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText('Budget ready')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'This week' })).toBeTruthy();
    const direction = closest(screen.getByRole('heading', { name: 'Direction' }), 'section');
    expect(within(direction).getByText('Next milestone: Budget ready')).toBeTruthy();
    expect(within(direction).getByText('1 step')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit: List monthly costs' }));
    expect(screen.getByLabelText<HTMLInputElement>('Move out').checked).toBe(true);
  });

  it('takes a milestone back so it is the next one again', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Goals' }));
    fireEvent.click(screen.getByRole('button', { name: 'New goal' }));
    fireEvent.input(screen.getByLabelText('Goal'), { target: { value: 'Move out' } });
    fireEvent.input(screen.getByLabelText('Next milestone'), { target: { value: 'Budget' } });
    fireEvent.submit(closest(screen.getByLabelText('Goal'), 'form'));
    fireEvent.click(screen.getByRole('button', { name: 'Mark the milestone as reached: Budget' }));
    fireEvent.click(screen.getByRole('button', { name: 'Take back the milestone: Budget' }));
    expect(
      screen.getByText('It stops counting as reached and goes back to being the next milestone.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Take it back' }));
    expect(screen.getByText('Milestone taken back.')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Mark the milestone as reached: Budget' }),
    ).toBeTruthy();
  });

  it('offers the weekly review on its day and records it', () => {
    setup({
      locale: 'en',
      theme: 'system',
      reviewDay: 3,
      sound: true,
    });
    capture('call the bank today');
    fireEvent.click(screen.getByRole('button', { name: 'Complete: call the bank' }));
    capture('pay a late bill');
    fireEvent.click(screen.getByRole('button', { name: 'Edit: pay a late bill' }));
    fireEvent.input(screen.getByLabelText('Due date'), { target: { value: '2026-12-01' } });
    fireEvent.submit(closest(screen.getByLabelText('Task'), 'form'));
    const card = screen.getByRole('complementary', { name: 'Weekly review' });
    fireEvent.click(within(card).getByRole('button', { name: 'Start' }));

    expect(screen.getByText('1 task done')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(within(screen.getByRole('dialog')).getByText('Overdue by 8 days')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Let go' }));
    expect(screen.getByText('Everything here is decided.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText(/No active goals yet/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));

    expect(screen.getByText('Review done. Enjoy the week.')).toBeTruthy();
    expect(screen.queryByRole('complementary', { name: 'Weekly review' })).toBeNull();
    expect(screen.queryAllByText('pay a late bill')).toHaveLength(0);
  });

  it('keeps a weekly routine from Settings and ticks it in the review', async () => {
    setup({ locale: 'en', theme: 'system', reviewDay: 3, sound: true });
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const addStep = (title: string) => {
      const input = screen.getByPlaceholderText('Add a step');
      fireEvent.input(input, { target: { value: title } });
      fireEvent.submit(closest(input, 'form'));
    };
    addStep('Empty the inbox');
    addStep('Check finances');
    fireEvent.click(screen.getByRole('button', { name: 'Move up: Check finances' }));
    expect(
      screen.getAllByRole<HTMLInputElement>('textbox', { name: /^Step/ }).map((el) => el.value),
    ).toEqual(['Check finances', 'Empty the inbox']);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    const card = () => screen.getByRole('complementary', { name: 'Weekly review' });
    fireEvent.click(within(card()).getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('heading', { name: 'Your routine' })).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Empty the inbox' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => {
      expect(within(card()).getByText('2 steps left this week.')).toBeTruthy();
    });
    fireEvent.click(within(card()).getByRole('button', { name: 'Continue' }));
    expect(
      screen.getByRole<HTMLInputElement>('checkbox', { name: 'Empty the inbox' }).checked,
    ).toBe(true);
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(screen.getByText(/Done for now/)).toBeTruthy();
    expect(within(card()).getByText('1 step left this week.')).toBeTruthy();
  });

  it('switches language and theme from Settings', () => {
    const { onSettingsChange } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByLabelText('Español'));
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      locale: 'es',
      theme: 'system',
      reviewDay: 0,
      sound: true,
    });
    expect(screen.getByRole('heading', { name: 'Hoy' })).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Oscuro'));
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      locale: 'es',
      theme: 'dark',
      reviewDay: 0,
      sound: true,
    });
  });
});
