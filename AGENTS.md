# Contributing to Lo de Hoy

Conventions for anyone working on Lo de Hoy, including coding assistants. Optimize for small changes that are easy to review.

## Language

- Code, comments, commit messages, docs and ADRs are in English.
- Conversations with the maintainer happen in Spanish (Argentina), directly and concisely.
- No em dashes in UI text, docs or commit messages: use commas, colons or parentheses.

## Workflow

1. Check `docs/ROADMAP.md` for the current phase and keep it up to date.
2. Work on `main` in small, focused commits (one concern each). Pull requests will be introduced once the app is in daily use.
3. Run `npm run check` (format, lint, typecheck, tests) and `npm run build` before pushing. CI runs the same.
4. Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`).
5. Commits are authored by the maintainer's git identity configured in the repository.
6. Record decisions that are hard to reverse in `docs/adr/`.

## Code rules

- Respect the layers in `docs/ARCHITECTURE.md`; ESLint enforces the import boundaries. Do not disable those rules.
- `domain/` and `state/` stay pure: no clock, DOM, storage or network. Pass "today" in as a `LocalDate`.
- No user-facing strings in code: add keys to `src/i18n/locales/en.ts` first, then to every other locale.
- Small, pure functions with a unit test next to them (`*.test.ts`).
- Prefer the platform and Intl APIs over new dependencies. Justify any new runtime dependency in the commit message.
- Product changes follow `docs/PRINCIPLES.md` and the evidence in it (no punishment, no streaks, no points). Update it when a decision changes.
