import { describe, expect, it } from 'vitest';
import type { LocalDate } from '../domain/date';
import { createTranslator } from '../i18n';
import { pastDayLabel } from './format';

const d = (s: string) => s as LocalDate;
const en = createTranslator('en');
const today = d('2026-12-16');

describe('pastDayLabel', () => {
  it('names recent days and dates older ones', () => {
    expect(pastDayLabel(today, today, en)).toBe('Today');
    expect(pastDayLabel(d('2026-12-15'), today, en)).toBe('Yesterday');
    expect(pastDayLabel(d('2026-12-13'), today, en)).toBe('Sunday');
    expect(pastDayLabel(d('2026-12-02'), today, en)).toBe('Wed, Dec 2');
    expect(pastDayLabel(d('2025-12-02'), today, en)).toBe('Tue, Dec 2, 2025');
  });
});
