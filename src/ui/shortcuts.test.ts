import { describe, expect, it } from 'vitest';
import { neighbourOf, shortcutFor, stepFrom } from './shortcuts';

const press = (key: string, mods: Partial<{ altKey: boolean; ctrlKey: boolean }> = {}) => ({
  key,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  ...mods,
});

describe('shortcutFor', () => {
  it('maps plain keys, ignoring case', () => {
    expect(shortcutFor(press('n'))).toBe('capture');
    expect(shortcutFor(press('X'))).toBe('complete');
    expect(shortcutFor(press('ArrowDown'))).toBe('next');
    expect(shortcutFor(press('?'))).toBe('help');
  });

  it('reorders with Alt and the arrows only', () => {
    expect(shortcutFor(press('ArrowUp', { altKey: true }))).toBe('moveUp');
    expect(shortcutFor(press('x', { altKey: true }))).toBeNull();
  });

  it('leaves Ctrl combinations and unknown keys alone', () => {
    expect(shortcutFor(press('z', { ctrlKey: true }))).toBeNull();
    expect(shortcutFor(press('q'))).toBeNull();
  });
});

describe('row navigation', () => {
  const ids = ['a', 'b', 'c'];

  it('steps and clamps at the ends', () => {
    expect(stepFrom(ids, null, 1)).toBe('a');
    expect(stepFrom(ids, 'a', 1)).toBe('b');
    expect(stepFrom(ids, 'c', 1)).toBe('c');
    expect(stepFrom(ids, 'a', -1)).toBe('a');
    expect(stepFrom([], null, 1)).toBeNull();
  });

  it('lands on the next row, or the previous one at the end', () => {
    expect(neighbourOf(ids, 'b')).toBe('c');
    expect(neighbourOf(ids, 'c')).toBe('b');
    expect(neighbourOf(['a'], 'a')).toBeNull();
  });
});
