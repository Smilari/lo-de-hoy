import {
  B,
  bareHour,
  E,
  formatTime,
  nextMonday,
  nextWeekday,
  offset,
  repeatEvery,
  repeatOnWeekday,
  rx,
  to24,
  upcomingDate,
} from './helpers';
import type { RepeatUnit } from '../repeat';
import type { Grammar } from './types';

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const monthIndex = (name: string) => MONTHS.indexOf(name.slice(0, 3)) + 1;
const UNITS: Readonly<Record<string, RepeatUnit>> = {
  day: 'day',
  week: 'week',
  month: 'month',
  year: 'year',
};
const NUMBER_WORDS: Readonly<Record<string, number>> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
};

/**
 * English capture grammar. Weekday names mean the next occurrence (1–7 days ahead).
 * Short weekday forms ("sun", "sat") are not recognised on purpose: they collide
 * with ordinary words ("buy sun cream").
 */
export const en: Grammar = {
  connectors: ['on', 'by', 'for', 'due', 'at'],
  rules: [
    {
      kind: 'repeat',
      pattern: rx(`${B}every\\s+(other\\s+)?(day|week|month|year)${E}`),
      resolve: (m) => repeatEvery(UNITS[m[2] ?? ''] ?? 'day', m[1] ? 2 : 1),
    },
    {
      kind: 'repeat',
      pattern: rx(`${B}every\\s+(\\d{1,2}|two|three|four)\\s+(day|week|month|year)s${E}`),
      resolve: (m) => {
        const n = NUMBER_WORDS[m[1] ?? ''] ?? Number(m[1]);
        return n >= 1 ? repeatEvery(UNITS[m[2] ?? ''] ?? 'day', n) : null;
      },
    },
    {
      kind: 'repeat',
      pattern: rx(`${B}every\\s+(${WEEKDAYS.join('|')})${E}`),
      resolve: (m, t) => repeatOnWeekday(t, WEEKDAYS.indexOf(m[1] ?? '')),
    },
    { kind: 'date', pattern: rx(`${B}(today|tonight)${E}`), resolve: () => ({ today: true }) },
    {
      kind: 'date',
      pattern: rx(`${B}(the\\s+)?day\\s+after\\s+tomorrow${E}`),
      resolve: (_, t) => offset(t, 2),
    },
    { kind: 'date', pattern: rx(`${B}(tomorrow|tmrw)${E}`), resolve: (_, t) => offset(t, 1) },
    {
      kind: 'date',
      pattern: rx(`${B}in\\s+(\\d{1,3}|a|an|one|two|three|four)\\s+(day|days|week|weeks)${E}`),
      resolve: (m, t) => {
        const n = NUMBER_WORDS[m[1] ?? ''] ?? Number(m[1]);
        return offset(t, (m[2] ?? '').startsWith('week') ? n * 7 : n);
      },
    },
    {
      kind: 'date',
      pattern: rx(`${B}next\\s+week${E}`),
      resolve: (_, t) => ({ due: nextMonday(t) }),
    },
    {
      kind: 'date',
      pattern: rx(`${B}((this|next)\\s+)?(${WEEKDAYS.join('|')})${E}`),
      resolve: (m, t) => ({ due: nextWeekday(t, WEEKDAYS.indexOf(m[3] ?? '')) }),
    },
    {
      kind: 'date',
      pattern: rx(`${B}${MONTH}\\s+(\\d{1,2})(st|nd|rd|th)?(,?\\s+(\\d{4}))?${E}`),
      resolve: (m, t) => {
        const due = upcomingDate(
          t,
          monthIndex(m[1] ?? ''),
          Number(m[2]),
          m[5] ? Number(m[5]) : undefined,
        );
        return due ? { due } : null;
      },
    },
    {
      kind: 'date',
      pattern: rx(`${B}(\\d{1,2})(st|nd|rd|th)?\\s+(of\\s+)?${MONTH}${E}`),
      resolve: (m, t) => {
        const due = upcomingDate(t, monthIndex(m[4] ?? ''), Number(m[1]));
        return due ? { due } : null;
      },
    },
    {
      kind: 'date',
      pattern: rx(`${B}(\\d{1,2})/(\\d{1,2})(/(\\d{2,4}))?${E}`),
      resolve: (m, t) => {
        const due = upcomingDate(t, Number(m[1]), Number(m[2]), m[4] ? Number(m[4]) : undefined);
        return due ? { due } : null;
      },
    },
    {
      kind: 'time',
      pattern: rx(`${B}(at\\s+)?(noon|midday)${E}`),
      resolve: () => ({ time: '12:00' }),
    },
    {
      kind: 'time',
      pattern: rx(`${B}(\\d{1,2})(:(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)(?![\\p{L}])`),
      resolve: (m) => {
        const hour = Number(m[1]);
        if (hour < 1 || hour > 12) return null;
        const time = formatTime(to24(hour, m[4]), Number(m[3] ?? 0));
        return time ? { time } : null;
      },
    },
    {
      kind: 'time',
      pattern: rx(`${B}(\\d{1,2}):(\\d{2})${E}`),
      resolve: (m) => {
        const time = formatTime(Number(m[1]), Number(m[2]));
        return time ? { time } : null;
      },
    },
    {
      kind: 'time',
      pattern: rx(`${B}at\\s+(\\d{1,2})${E}`),
      resolve: (m) => {
        const time = formatTime(bareHour(Number(m[1])));
        return time ? { time } : null;
      },
    },
  ],
};
