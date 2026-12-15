import { en } from './locales/en';
import { es } from './locales/es';
import type { Messages, MessageKey, Params, PluralForms, PluralKey } from './types';

export type { MessageKey, Messages, Params, PluralKey } from './types';

/** To add a language: create locales/<code>.ts typed as Messages and register it here. */
const CATALOG = { en, es } as const satisfies Record<string, Messages>;

export type Locale = keyof typeof CATALOG;
export const SUPPORTED_LOCALES = Object.keys(CATALOG) as Locale[];
export const DEFAULT_LOCALE: Locale = 'en';

export function isLocale(value: string): value is Locale {
  return value in CATALOG;
}

/**
 * Picks the best supported locale from the user's preferences (e.g. navigator.languages).
 * Matches the exact tag first, then the base language ("es-AR" -> "es"), else English.
 */
export function resolveLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const lower = tag.toLowerCase();
    if (isLocale(lower)) return lower;
    const base = lower.split('-')[0] ?? '';
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

export interface Translator {
  readonly locale: Locale;
  t(key: MessageKey, params?: Params): string;
  plural(key: PluralKey, count: number, params?: Params): string;
  date(value: Date, options?: Intl.DateTimeFormatOptions): string;
  number(value: number, options?: Intl.NumberFormatOptions): string;
}

function lookup(messages: Messages, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => {
    return typeof node === 'object' && node !== null
      ? (node as Record<string, unknown>)[part]
      : undefined;
  }, messages);
}

function interpolate(template: string, params: Params = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export function createTranslator(locale: Locale): Translator {
  const messages: Messages = CATALOG[locale];
  const pluralRules = new Intl.PluralRules(locale);
  const numbers = new Intl.NumberFormat(locale);

  return {
    locale,
    t(key, params) {
      const value = lookup(messages, key);
      return typeof value === 'string' ? interpolate(value, params) : key;
    },
    plural(key, count, params) {
      const forms = lookup(messages, key) as PluralForms | undefined;
      if (!forms) return key;
      const form = forms[pluralRules.select(count)] ?? forms.other;
      return interpolate(form, { ...params, count: numbers.format(count) });
    },
    date(value, options = { dateStyle: 'medium' }) {
      return new Intl.DateTimeFormat(locale, options).format(value);
    },
    number(value, options) {
      return new Intl.NumberFormat(locale, options).format(value);
    },
  };
}
