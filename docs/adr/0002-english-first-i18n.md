# 0002. English first, typed translations

> Inherited from Moss (archived), the project this codebase started from.

- Status: accepted
- Date: 2026-12-13

## Context

The app targets English speakers first, ships with Spanish, and should accept more languages later without refactoring.

## Decision

- `src/i18n/locales/en.ts` is the source of truth. Other locales are typed as `Messages`, so a missing key is a compile error (and a test checks it at runtime too).
- A small in-house translator (no dependency): dotted keys, `{param}` interpolation, plurals via `Intl.PluralRules`, dates and numbers via `Intl`.
- The locale is resolved from the saved choice, then `navigator.languages`, then English.
- Spanish uses neutral "tú". A regional variant (e.g. `es-AR` with "vos") can be added later as an override.
- Code, comments and docs are in English.

## Consequences

- No user-facing strings in components: everything goes through the translator.
- If translations grow large or need external translators, we can move the catalogs to JSON without changing call sites.
- Natural-language date input ("next Tuesday") will need a parser per language.
