import { describe, expect, it } from 'vitest';
import { createTranslator, resolveLocale } from './index';
import { en } from './locales/en';
import { es } from './locales/es';

/** Flattens a message tree into dotted keys, treating plural objects as leaves. */
function keysOf(tree: object, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]: [string, unknown]) => {
    const path = `${prefix}${key}`;
    if (typeof value === 'string') return [path];
    if (value && typeof value === 'object' && 'other' in value) return [path];
    return keysOf(value as object, `${path}.`);
  });
}

describe('resolveLocale', () => {
  it('defaults to English', () => {
    expect(resolveLocale([])).toBe('en');
    expect(resolveLocale(['fr-FR', 'de'])).toBe('en');
  });

  it('matches the base language', () => {
    expect(resolveLocale(['es-AR', 'en'])).toBe('es');
    expect(resolveLocale(['EN-gb'])).toBe('en');
  });
});

describe('translator', () => {
  it('translates and interpolates', () => {
    expect(createTranslator('en').t('tasks.todayFull', { limit: 3 })).toBe(
      'Today already has 3 tasks.',
    );
    expect(createTranslator('es').t('tasks.todayFull', { limit: 3 })).toBe(
      'Hoy ya tiene 3 tareas.',
    );
  });

  it('pluralizes with the language rules', () => {
    const t = createTranslator('es');
    expect(t.plural('tasks.count', 1)).toBe('1 tarea');
    expect(t.plural('tasks.count', 2)).toBe('2 tareas');
    expect(createTranslator('en').plural('tasks.count', 1200)).toBe('1,200 tasks');
  });

  it('formats dates for the locale', () => {
    const date = new Date(2026, 11, 13);
    expect(createTranslator('es').date(date, { month: 'long' })).toBe('diciembre');
    expect(createTranslator('en').date(date, { month: 'long' })).toBe('December');
  });

  it('keeps every locale complete', () => {
    expect(keysOf(es).sort()).toEqual(keysOf(en).sort());
  });
});

describe('catalog style', () => {
  it('uses no em dashes in any locale', () => {
    for (const catalog of [en, es]) expect(JSON.stringify(catalog)).not.toContain('\u2014');
  });
});
