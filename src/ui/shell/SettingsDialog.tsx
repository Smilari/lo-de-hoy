import { useEffect, useRef } from 'preact/hooks';
import type { Weekday } from '../../domain/review';
import type { Locale, Translator } from '../../i18n';
import { RoutineEditor, type RoutineEditorProps } from '../review/RoutineEditor';
import { DataSection, type DataSectionProps } from './DataSection';

/** Monday first. */
const WEEK: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export type ThemeSetting = 'system' | 'light' | 'dark';
export const THEMES: readonly ThemeSetting[] = ['system', 'light', 'dark'];

/** Language names are shown in their own language, so they are not translated. */
const LANGUAGE_NAMES: Readonly<Record<Locale, string>> = { en: 'English', es: 'Español' };
const THEME_KEYS = {
  system: 'settings.themeSystem',
  light: 'settings.themeLight',
  dark: 'settings.themeDark',
} as const;

export interface SettingsDialogProps {
  readonly i18n: Translator;
  readonly locales: readonly Locale[];
  readonly theme: ThemeSetting;
  readonly onLocale: (locale: Locale) => void;
  readonly onTheme: (theme: ThemeSetting) => void;
  readonly sound: boolean;
  readonly onSound: (on: boolean) => void;
  readonly reviewDay: Weekday;
  readonly routine: RoutineEditorProps;
  readonly onReviewDay: (day: Weekday) => void;
  readonly data: Omit<DataSectionProps, 'i18n'>;
  readonly onShortcuts: () => void;
  readonly onClose: () => void;
}

export function SettingsDialog({
  i18n,
  locales,
  theme,
  onLocale,
  onTheme,
  sound,
  onSound,
  reviewDay,
  onReviewDay,
  routine,
  data,
  onShortcuts,
  onClose,
}: SettingsDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} class="sheet" aria-labelledby="settings-title" onClose={onClose}>
      <div class="sheet__body">
        <h2 id="settings-title" class="sheet__title">
          {i18n.t('settings.title')}
        </h2>
        <fieldset class="choice">
          <legend>{i18n.t('settings.language')}</legend>
          {locales.map((locale) => (
            <label key={locale} class="choice__option">
              <input
                type="radio"
                name="locale"
                checked={i18n.locale === locale}
                onChange={() => {
                  onLocale(locale);
                }}
              />
              <span lang={locale}>{LANGUAGE_NAMES[locale]}</span>
            </label>
          ))}
        </fieldset>
        <fieldset class="choice">
          <legend>{i18n.t('settings.theme')}</legend>
          {THEMES.map((option) => (
            <label key={option} class="choice__option">
              <input
                type="radio"
                name="theme"
                checked={theme === option}
                onChange={() => {
                  onTheme(option);
                }}
              />
              <span>{i18n.t(THEME_KEYS[option])}</span>
            </label>
          ))}
        </fieldset>
        <div class="toggles">
          <label class="toggle">
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => {
                onSound(e.currentTarget.checked);
              }}
            />
            <span>{i18n.t('settings.sound')}</span>
          </label>
        </div>
        <label class="field">
          <span>{i18n.t('review.day')}</span>
          <select
            value={String(reviewDay)}
            onChange={(e) => {
              onReviewDay(Number(e.currentTarget.value) as Weekday);
            }}
          >
            {WEEK.map((day) => (
              <option key={day} value={String(day)}>
                {/* 2026-12-07 is a Monday: offset to name each weekday in the user's language. */}
                {i18n.date(new Date(2026, 11, 7 + ((day + 6) % 7)), { weekday: 'long' })}
              </option>
            ))}
          </select>
        </label>
        <RoutineEditor {...routine} />
        <DataSection i18n={i18n} {...data} />
        <div class="sheet__actions">
          <button type="button" class="button button--ghost" onClick={onShortcuts}>
            {i18n.t('shortcuts.open')}
          </button>
          <span class="spacer" />
          <button
            type="button"
            class="button button--primary"
            onClick={() => dialog.current?.close()}
          >
            {i18n.t('settings.close')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
