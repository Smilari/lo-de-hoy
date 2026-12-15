import { describe, expect, it } from 'vitest';
import type { LocalDate } from './date';
import {
  bucketOf,
  complete,
  createTask,
  decodeTask,
  leaveToday,
  moveTo,
  orderBetween,
  planForToday,
  reopen,
  TODAY_LIMIT,
  type TaskId,
} from './task';

const today = '2026-12-13' as LocalDate;
const base = createTask({
  id: 't1' as TaskId,
  title: '  Call the bank  ',
  createdAt: '2026-12-01T10:00:00Z',
});

describe('createTask', () => {
  it('trims the title and starts open', () => {
    expect(base.title).toBe('Call the bank');
    expect(base.completedAt).toBeNull();
  });

  it('rejects an empty title', () => {
    expect(() => createTask({ id: 't2' as TaskId, title: '   ', createdAt: '' })).toThrow();
  });
});

describe('bucketOf', () => {
  it('puts undated tasks in the week, or later when parked', () => {
    expect(bucketOf(base, today)).toBe('week');
    expect(bucketOf({ ...base, someday: true }, today)).toBe('later');
  });

  it('uses the due date', () => {
    expect(bucketOf({ ...base, due: '2026-12-10' as LocalDate }, today)).toBe('overdue');
    expect(bucketOf({ ...base, due: today }, today)).toBe('today');
    expect(bucketOf({ ...base, due: '2026-12-19' as LocalDate }, today)).toBe('week');
    expect(bucketOf({ ...base, due: '2026-12-20' as LocalDate }, today)).toBe('later');
  });

  it('shows tasks planned for today in Today', () => {
    expect(bucketOf(planForToday(base, today, 0), today)).toBe('today');
  });

  it('moves an overdue task to Today when it is picked for today', () => {
    const overdue = { ...base, due: '2026-12-10' as LocalDate };
    expect(bucketOf(planForToday(overdue, today, 0), today)).toBe('today');
  });
});

describe('leaveToday', () => {
  it('only unplans a task picked for today', () => {
    const planned = planForToday(base, today, 0);
    const left = leaveToday(planned, today);
    expect(left.plannedFor).toBeNull();
    expect(left.due).toBeNull();
    expect(bucketOf(left, today)).toBe('week');
  });

  it('moves a task due today or earlier to tomorrow, so it really leaves', () => {
    for (const due of [today, '2026-12-10' as LocalDate]) {
      const left = leaveToday({ ...base, due }, today);
      expect(left.due).toBe('2026-12-14');
      expect(bucketOf(left, today)).toBe('week');
    }
  });
});

describe('planForToday', () => {
  it('refuses when Today is full', () => {
    expect(() => planForToday(base, today, TODAY_LIMIT)).toThrow();
  });
});

describe('complete / reopen', () => {
  it('keeps the first completion time', () => {
    const done = complete(base, '2026-12-13T12:00:00Z', today);
    expect(done.completedOn).toBe(today);
    expect(complete(done, '2026-12-14T12:00:00Z', '2026-12-14' as LocalDate).completedAt).toBe(
      '2026-12-13T12:00:00Z',
    );
    expect(reopen(done)).toMatchObject({ completedAt: null, completedOn: null });
  });
});

describe('orderBetween', () => {
  it('places items between, before and after neighbours', () => {
    expect(orderBetween(1, 2)).toBe(1.5);
    expect(orderBetween(undefined, 4)).toBe(3);
    expect(orderBetween(4, undefined)).toBe(5);
    expect(orderBetween(undefined, undefined)).toBe(0);
  });
});

describe('decodeTask', () => {
  it('accepts a stored task and fills missing optional fields', () => {
    const decoded = decodeTask({
      id: 't9',
      title: 'Stored',
      createdAt: '2026-12-01T10:00:00Z',
      due: '2026-12-20',
    });
    expect(decoded).toMatchObject({
      id: 't9',
      title: 'Stored',
      due: '2026-12-20',
      firstStep: '',
      order: 0,
      someday: false,
      repeat: null,
    });
  });

  it('keeps a valid repeat and drops a broken one without losing the task', () => {
    const base = { id: 't', title: 'x', createdAt: 'x', due: '2026-12-20' };
    const repeat = { unit: 'month', every: 1, start: '2026-12-20' };
    expect(decodeTask({ ...base, repeat })?.repeat).toEqual(repeat);
    expect(decodeTask({ ...base, repeat: { unit: 'hourly' } })?.repeat).toBeNull();
  });

  it('rejects malformed data', () => {
    expect(decodeTask(null)).toBeNull();
    expect(decodeTask({ id: 't', title: '', createdAt: 'x' })).toBeNull();
    expect(decodeTask({ id: 't', title: 'x', createdAt: 'x', due: '2026-13-40' })).toBeNull();
    expect(decodeTask({ id: 't', title: 'x', createdAt: 'x', time: 5 })).toBeNull();
  });
});

describe('moveTo', () => {
  it('moves tasks between Today, This week and Later', () => {
    const inToday = moveTo(base, 'today', today);
    expect(inToday && bucketOf(inToday, today)).toBe('today');
    const back = inToday && moveTo(inToday, 'week', today);
    expect(back && bucketOf(back, today)).toBe('week');
    const parked = moveTo(base, 'later', today);
    expect(parked && bucketOf(parked, today)).toBe('later');
    const unparked = parked && moveTo(parked, 'week', today);
    expect(unparked?.someday).toBe(false);
  });

  it('moves a task due today to tomorrow when it leaves Today', () => {
    const moved = moveTo({ ...base, due: today }, 'week', today);
    expect(moved?.due).toBe('2026-12-14');
  });

  it('keeps dated tasks out of Later', () => {
    expect(moveTo({ ...base, due: '2026-12-15' as LocalDate }, 'later', today)).toBeNull();
  });
});
