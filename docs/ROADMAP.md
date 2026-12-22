# Roadmap

One phase at a time. A phase is done when its exit criteria are met and `npm run check` passes. Update this file whenever a phase starts or ends.

| #   | Phase                       | Status |
| --- | --------------------------- | ------ |
| 1   | Core from Moss              | Done   |
| 2   | Parity with the old version | Done   |
| 3   | Replace the old version     | Done   |
| 4   | Clean and alive (design)    | Done   |
| 5   | Glanceable progress         | Active |

## 1. Core from Moss

Done (ADR 0005): tasks with plain-language capture and dictation; Today (up to three), This week and Later, with overdue; drag between lists; first steps (built-in hints or Claude); repeats, dates and times; suggestion for Today with "not today"; focus timer; undo; goals (up to three, next milestone, reason, obstacle and if-then plan), steps linked to goals, taking a milestone back; weekly review on a chosen day; import (own exports and the previous version's) and export; Claude database with offline fallback; English and Spanish; sounds.

## 2. Parity with the old version

Everything the single-file version did that daily use relies on, before it is replaced:

- Swipe a task right to complete it, left to delete it. Done.
- Keyboard shortcuts: N new, J and K move, X complete, H today, D later, Alt and arrows reorder, Delete, Enter open, R review, Z undo, O new goal, F focus, ? the list of shortcuts. Done.
- The personal weekly review checklist, as an editable routine next to the guided review (ADR 0006). Done.
- Milestone suggestions from Claude when editing a goal. Done.
- The Done list: the latest completed tasks by day, to reopen one (missed in the first comparison). Done.
- The goals summary ("Rumbo") on the home screen: each goal with its next milestone and open steps. Done; its richer, glanceable form belongs to phase 5.
- First-load migration of the old data (`tareas`, `objetivos`, `repaso`), checked against a copy of the real data. Done.
- Exit: nothing the maintainer uses daily is missing.

## 3. Replace the old version

- Published in the Lo de Hoy artifact on 2026-12-15 (version `1797350803-076a`, previous `1797176863-09fe`). After a week of daily use without going back, the old collections (`tareas`, `objetivos`, `repaso`) were deleted on 2026-12-22. The migration code stays for imports of old export files.
- Exit: a week of daily use without going back.

## 4. Clean and alive (design)

- A design pass with clean graphics and meaningful, light animation: completing, planning, moving, the focus timer, the review. Started: rows glide between lists, rise in and fade out with the View Transitions API (`src/ui/viewTransition.ts`). Then: a burst when completing, a bump on the Today count, an all-done moment with a shooting star, sheets that rise in, Later and Done that open smoothly, the page settling in on load, a breathing sky. Then the focus timer (gradient ring with a moving head, a halo that breathes while it runs, a blink when paused, a burst at the end) and the review (pages slide in, steps fill, routine and goals arrive in turn, the sky celebrates a finished review). Dark theme reviewed: toast, backdrop, destructive text and radio buttons have their own night values.
- Dark theme review. Done.
- The background: the previous version's Today panel changed with the time of day (morning, day, afternoon, night with stars). Done in a cleaner form: the Today column is a sky panel interpolated minute by minute (`src/ui/sky.ts`), on an indigo palette.

## 5. Glanceable progress

- A calm view of the week (what got done, steps toward each goal) on the home screen, never a score or a streak (see `docs/PRINCIPLES.md`).
- A ring next to today's count, one segment per task (`src/ui/progress`). Done.
- The week in dots (`src/ui/progress/WeekStrip.tsx`): a dot per day that opens that day's tasks, earlier weeks and a search. It replaces the Done list, which only got longer. An empty day has no mark against it. Done.
- Each goal's path of reached milestones, on its card and in the home summary (`src/ui/goals/GoalPath.tsx`). Done.
- In the weekly review, a decision on tasks that have waited in Later for more than a month: this week, a date, another month or let it go. Done, one task at a time (`src/ui/review/TidyStep.tsx`); an answered task is not asked about again for a month.
- Quick actions on a task with a right click or the menu key (`src/ui/menu`). Not on touch, where press and hold already drags. Done.
