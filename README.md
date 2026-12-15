# Lo de Hoy

**A calm list for today, this week and later.** Capture tasks in plain language or by voice, pick up to three for today with an explained suggestion, keep the rest for this week or later, focus with a visible timer, keep up to three goals with a next milestone and an if-then plan, and look back once a week.

It runs as a Claude artifact, and the same build works as a website.

## Principles

- **Few things at a time.** Three tasks for today, a few goals, one next milestone per goal.
- **Progress you can see at a glance**, not points to optimize.
- **No punishment.** No streaks to break, no lost progress, everything can be undone.
- **English first**, with Spanish included.

The reasoning and the research behind it live in [`docs/PRINCIPLES.md`](docs/PRINCIPLES.md).

## Development

Requires Node 22 or newer; CI uses the version in `.nvmrc`.

```sh
npm install
npm run dev        # local dev server
npm run check      # format, lint, typecheck and tests (what CI runs)
npm run build      # production build in dist/
```

## Project docs

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): layers, boundaries and where code goes
- [`docs/PRINCIPLES.md`](docs/PRINCIPLES.md): product principles and the evidence behind them
- [`docs/ROADMAP.md`](docs/ROADMAP.md): phases, status and exit criteria
- [`docs/adr/`](docs/adr): architecture decision records
- [`AGENTS.md`](AGENTS.md): contribution conventions and workflow

This codebase started from Moss, a gamified version that was archived; see ADR 0005.
