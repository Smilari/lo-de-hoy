# 0006. The weekly review keeps a routine of the person's own steps

- Status: accepted
- Date: 2026-12-15

## Context

The previous version's weekly review was a fixed checklist (empty the inbox, cleaning, finances, go through the tasks, look at the goals) that could be done in pieces over the weekend. Lo de Hoy's review was a guided sheet (look back, tidy up, one step per goal) that counted only once finished. The maintainer relies on the checklist, and other people's routines differ.

## Decision

- A **routine** is a list of the person's own steps (`lists/routine`, at most eight), edited in the settings. It syncs like tasks, so it is the same on every device.
- A **review** is a per-week record of ticked step ids: the routine's steps plus `guided`, which stands for the guided sheet. The record exists from the first tick, and that already counts as a review that week. The home card stays until every step is ticked, showing how many are left.
- Routine steps are ticked on the first page of the review sheet, as they happen. Finishing the sheet ticks `guided`.
- Reviews stored before this change are read as `guided` done. The previous version's checklist keys keep their ids (`mail`, `limpieza`, `finanzas`); `tareas` and `rumbo` become `guided`. Its fixed checklist becomes the routine only for someone who used it.

## Consequences

- Nobody has to finish everything at once, and no week is ever "failed": a missed week simply passes.
- Step titles are free text, so they are data and stay in the language they were written in.
- Removing a routine step leaves its id in past reviews, where it is ignored.
