# 0005. Start from Moss's functional core and replace the single-file version

- Status: accepted
- Date: 2026-12-15

## Context

Lo de Hoy began as a single hand-written HTML file (about 97 KB, no tests) published as a Claude artifact. Moss, a gamified task app built on top of the same ideas, grew a tested, layered codebase (TypeScript, Preact, ports and adapters, i18n) but its game layer (a creature on a floating island) did not convince its maintainer and similar apps show little traction. Moss was archived.

## Decision

- Lo de Hoy is rebuilt from Moss's functional core: tasks, capture, focus, goals, weekly review, import and export, storage and sync. Everything game related (creature, seeds, island, landmarks, album, developer mode, music) is left out.
- It is published in the same Lo de Hoy artifact, replacing the single-file version.
- On first load inside the artifact, the previous version's data (`tareas`, `objetivos`, `repaso`) is copied into the new lists with the existing importer. The old collections are only read, never changed, so the previous version can be republished if needed. A marker document records that the migration ran.
- English stays the source language, with Spanish included.

## Consequences

- The app keeps the tests and boundaries that made Moss reliable, without the cost of the game.
- Features the single-file version had and Moss did not (swipe gestures, the full set of keyboard shortcuts, the personal weekly review checklist, milestone suggestions, the goals summary on the home screen) must be ported before the new version replaces the old one, so daily use does not lose anything. See `docs/ROADMAP.md`.
