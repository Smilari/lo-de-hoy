import { daysBetween, parseLocalDate, type LocalDate } from '../domain/date';
import type { RepeatPattern } from '../domain/repeat';
import { WEEK_WINDOW_DAYS } from '../domain/task';
import type { Translator } from '../i18n';

/** A short, friendly label for a date: "Today", "Tomorrow", "Fri", "Dec 20". */
export function dayLabel(day: LocalDate, today: LocalDate, i18n: Translator): string {
  const diff = daysBetween(today, day);
  if (diff === 0) return i18n.t('dates.today');
  if (diff === 1) return i18n.t('dates.tomorrow');
  if (diff === -1) return i18n.t('dates.yesterday');
  const date = parseLocalDate(day);
  if (diff > 1 && diff <= WEEK_WINDOW_DAYS) return i18n.date(date, { weekday: 'short' });
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return i18n.date(date, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/** A heading for a day gone by: "Today", "Yesterday", "Monday", "Dec 2". */
export function pastDayLabel(day: LocalDate, today: LocalDate, i18n: Translator): string {
  const diff = daysBetween(today, day);
  if (diff === 0) return i18n.t('dates.today');
  if (diff === -1) return i18n.t('dates.yesterday');
  const date = parseLocalDate(day);
  if (diff < -1 && diff > -WEEK_WINDOW_DAYS) return i18n.date(date, { weekday: 'long' });
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return i18n.date(date, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/** Formats "HH:MM" in the locale's style (5:00 PM, 17:00). */
export function timeLabel(time: string, i18n: Translator): string {
  const [h, m] = time.split(':').map(Number);
  const date = new Date(2000, 0, 1, h ?? 0, m ?? 0);
  return i18n.date(date, { hour: 'numeric', minute: '2-digit' });
}

export function whenLabel(
  due: LocalDate | null,
  time: string | null,
  today: LocalDate,
  i18n: Translator,
): string {
  const parts = [due ? dayLabel(due, today, i18n) : '', time ? timeLabel(time, i18n) : ''];
  return parts.filter(Boolean).join(' · ');
}

/** "Every week", "Every 2 months". */
export function repeatLabel(repeat: RepeatPattern, i18n: Translator): string {
  return i18n.plural(`repeat.${repeat.unit}`, repeat.every);
}

/** "9:05" from milliseconds, rounding up so the clock never shows 0:00 early. */
export function clockLabel(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60))}:${String(total % 60).padStart(2, '0')}`;
}
