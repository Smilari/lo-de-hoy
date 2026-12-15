import { describe, expect, it } from 'vitest';
import {
  decodeFocus,
  elapsed,
  isFinished,
  isFresh,
  minutes,
  pause,
  play,
  remaining,
  settle,
  startFocus,
  withDuration,
} from './focus';
import type { TaskId } from './task';

const id = 't1' as TaskId;

describe('focus session', () => {
  it('counts time only while running', () => {
    let s = startFocus(id, minutes(10));
    expect(remaining(s, 0)).toBe(minutes(10));
    s = play(s, 1_000);
    expect(elapsed(s, 61_000)).toBe(60_000);
    s = pause(s, 61_000);
    expect(elapsed(s, 999_999)).toBe(60_000);
    s = play(s, 100_000);
    expect(elapsed(s, 130_000)).toBe(90_000);
  });

  it('finishes at the set length and starts another round on play', () => {
    let s = play(startFocus(id, minutes(5)), 0);
    expect(isFinished(s, minutes(6))).toBe(true);
    expect(remaining(s, minutes(6))).toBe(0);
    s = settle(s, minutes(6));
    expect(s.startedAt).toBeNull();
    s = play(s, minutes(7));
    expect(remaining(s, minutes(7))).toBe(minutes(5));
  });

  it('lets the length change only before starting', () => {
    const fresh = startFocus(id);
    expect(isFresh(fresh)).toBe(true);
    expect(withDuration(fresh, minutes(25)).durationMs).toBe(minutes(25));
    const started = play(fresh, 0);
    expect(withDuration(started, minutes(25))).toBe(started);
  });

  it('decodes stored sessions and rejects broken ones', () => {
    const s = play(startFocus(id), 5);
    expect(decodeFocus(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(decodeFocus({ taskId: 't', durationMs: -1, elapsedMs: 0, startedAt: null })).toBeNull();
    expect(decodeFocus('x')).toBeNull();
  });
});
