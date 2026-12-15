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

// Text is folded before matching: lowercase and without accents ("sábado" -> "sabado").
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTH =
  '(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:t(?:iembre)?)?|set(?:iembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)';
const monthIndex = (name: string) => {
  const key = name.startsWith('set') ? 'sep' : name.slice(0, 3);
  return MONTHS.indexOf(key) + 1;
};
// Singular and plural, folded ("años" -> "anos").
const UNITS: Readonly<Record<string, RepeatUnit>> = {
  dia: 'day',
  dias: 'day',
  semana: 'week',
  semanas: 'week',
  mes: 'month',
  meses: 'month',
  ano: 'year',
  anos: 'year',
};
const UNIT = '(dias?|semanas?|mes|meses|anos?)';
const NUMBER_WORDS: Readonly<Record<string, number>> = {
  un: 1,
  una: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
};

/**
 * Spanish capture grammar. "mañana" after "la/esta" ("a la mañana") means morning,
 * not tomorrow. Weekday names mean the next occurrence (1–7 days ahead).
 */
export const es: Grammar = {
  connectors: ['el', 'para', 'a', 'en'],
  rules: [
    {
      kind: 'repeat',
      pattern: rx(`${B}(cada|todos\\s+los|todas\\s+las)\\s+${UNIT}${E}`),
      resolve: (m) => repeatEvery(UNITS[m[2] ?? ''] ?? 'day'),
    },
    {
      kind: 'repeat',
      pattern: rx(`${B}cada\\s+(\\d{1,2}|dos|tres|cuatro)\\s+${UNIT}${E}`),
      resolve: (m) => {
        const n = NUMBER_WORDS[m[1] ?? ''] ?? Number(m[1]);
        return n >= 1 ? repeatEvery(UNITS[m[2] ?? ''] ?? 'day', n) : null;
      },
    },
    {
      kind: 'repeat',
      pattern: rx(`${B}(dia|semana|mes|ano)\\s+por\\s+medio${E}`),
      resolve: (m) => repeatEvery(UNITS[m[1] ?? ''] ?? 'day', 2),
    },
    {
      kind: 'repeat',
      pattern: rx(`${B}(cada|todos\\s+los)\\s+(${WEEKDAYS.join('|')})s?${E}`),
      resolve: (m, t) => repeatOnWeekday(t, WEEKDAYS.indexOf(m[2] ?? '')),
    },
    { kind: 'date', pattern: rx(`${B}(hoy|esta\\s+noche)${E}`), resolve: () => ({ today: true }) },
    { kind: 'date', pattern: rx(`${B}pasado\\s+manana${E}`), resolve: (_, t) => offset(t, 2) },
    {
      kind: 'date',
      pattern: rx(`${B}(?<!(la|esta)\\s+)manana${E}`),
      resolve: (_, t) => offset(t, 1),
    },
    {
      kind: 'date',
      pattern: rx(
        `${B}en\\s+(\\d{1,3}|un|una|uno|dos|tres|cuatro)\\s+(dia|dias|semana|semanas)${E}`,
      ),
      resolve: (m, t) => {
        const n = NUMBER_WORDS[m[1] ?? ''] ?? Number(m[1]);
        return offset(t, (m[2] ?? '').startsWith('semana') ? n * 7 : n);
      },
    },
    {
      kind: 'date',
      pattern: rx(
        `${B}((la\\s+)?semana\\s+que\\s+viene|(la\\s+)?proxima\\s+semana|(la\\s+)?semana\\s+proxima)${E}`,
      ),
      resolve: (_, t) => ({ due: nextMonday(t) }),
    },
    {
      kind: 'date',
      pattern: rx(
        `${B}((este|el\\s+proximo|proximo)\\s+)?(${WEEKDAYS.join('|')})(\\s+que\\s+viene)?${E}`,
      ),
      resolve: (m, t) => ({ due: nextWeekday(t, WEEKDAYS.indexOf(m[3] ?? '')) }),
    },
    {
      kind: 'date',
      pattern: rx(`${B}(\\d{1,2})\\s+(de\\s+)?${MONTH}(\\s+(de\\s+)?(\\d{4}))?${E}`),
      resolve: (m, t) => {
        const due = upcomingDate(
          t,
          monthIndex(m[3] ?? ''),
          Number(m[1]),
          m[6] ? Number(m[6]) : undefined,
        );
        return due ? { due } : null;
      },
    },
    {
      kind: 'date',
      pattern: rx(`${B}(\\d{1,2})/(\\d{1,2})(/(\\d{2,4}))?${E}`),
      resolve: (m, t) => {
        const due = upcomingDate(t, Number(m[2]), Number(m[1]), m[4] ? Number(m[4]) : undefined);
        return due ? { due } : null;
      },
    },
    { kind: 'time', pattern: rx(`${B}al\\s+mediodia${E}`), resolve: () => ({ time: '12:00' }) },
    {
      kind: 'time',
      pattern: rx(
        `${B}(a\\s+las?\\s+)?(\\d{1,2})(:(\\d{2}))?\\s*(hs|h|am|pm)?(\\s+de\\s+la\\s+(manana|tarde|noche))?${E}`,
      ),
      resolve: (m) => {
        const explicit =
          m[1] !== undefined || m[3] !== undefined || m[5] !== undefined || m[6] !== undefined;
        if (!explicit) return null;
        let hour = Number(m[2]);
        const meridiem = m[5] === 'am' || m[5] === 'pm' ? m[5] : undefined;
        if (meridiem) {
          if (hour < 1 || hour > 12) return null;
          hour = to24(hour, meridiem);
        }
        if ((m[7] === 'tarde' || m[7] === 'noche') && hour < 12) hour += 12;
        else if (!meridiem && m[7] === undefined && m[3] === undefined && m[5] === undefined)
          hour = bareHour(hour);
        const time = formatTime(hour, Number(m[4] ?? 0));
        return time ? { time } : null;
      },
    },
  ],
};
