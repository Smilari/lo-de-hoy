# Architecture

Lo de Hoy is a static web app (TypeScript + Vite) built so the same code can run as a Claude artifact, as a website/PWA, and later inside a native wrapper (Capacitor or a Trusted Web Activity) for Android.

## Layers

```
src/
  domain/   Tasks, goals, dates, progress events. Pure TypeScript, no I/O.
  state/    App state: pure reducers (actions, undo) and selectors over the domain.
  i18n/     Translations and locale-aware formatting. English is the source of truth.
  storage/  Ports (interfaces) and adapters (memory, browser storage, Claude DB).
  platform/ Optional platform features behind ports (dictation, AI suggestions); absent ones are null.
  ui/       Preact components: rendering and interaction.
  app/      Composition root: reads the clock, picks adapters, wires everything.
```

Dependency rules (enforced by ESLint's `no-restricted-imports`, see `eslint.config.js`):

| Layer    | May import                                                              |
| -------- | ----------------------------------------------------------------------- |
| domain   | nothing outside `domain/`                                               |
| state    | `domain/`                                                               |
| i18n     | `domain/`                                                               |
| storage  | `domain/`                                                               |
| platform | `domain/`                                                               |
| ui       | `domain/`, `state/`, `i18n/`, `storage/ports`, `platform/ports` (types) |
| app      | everything                                                              |

## Key ideas

- **Pure core.** `domain/` and `state/` never read the clock, the DOM or storage. "Today" is passed in as a `LocalDate`. That makes them trivial to test and portable to any platform.
- **Progress as events.** Completed tasks, reached milestones and done reviews are also exposed as `ProgressEvent`s, so summaries can be computed without knowing how tasks and goals are stored.
- **Ports and adapters for storage.** The app talks to `Repository<T>`; each platform supplies an adapter. Running as a Claude artifact uses Claude's database; elsewhere, browser storage (IndexedDB). See ADR 0003.
- **Migration from the previous version.** The first time it runs inside the Lo de Hoy artifact, `storage/legacy-migration.ts` copies the previous single-file version's data (`tareas`, `objetivos`, `repaso`) into the new lists. The old collections are only read. See ADR 0005.
- **No user-facing strings in code.** Every visible text goes through `i18n` (ADR 0002).

## Adding things

- New user-facing text → add the key to `src/i18n/locales/en.ts` first, then to every other locale (the compiler and a test enforce completeness).
- New language → create `src/i18n/locales/<code>.ts` typed as `Messages` and register it in `src/i18n/index.ts`.
- New rule about tasks/goals → `domain/`, with a unit test next to it.
- A product decision → `docs/PRINCIPLES.md`, with the evidence behind it.
- A decision that is hard to reverse → write an ADR in `docs/adr/`.
