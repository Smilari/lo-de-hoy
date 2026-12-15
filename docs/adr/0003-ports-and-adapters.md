# 0003. Pure core with ports and adapters

> Inherited from Moss (archived), the project this codebase started from.

- Status: accepted
- Date: 2026-12-13

## Context

Data must live in Claude's database while the app runs as an artifact, and in browser storage (or a backend) on the web or Android. Each artifact's database is private to it, and Claude-specific features (AI suggestions, dictation) are not available outside Claude.

## Decision

- `domain/` and `state/` are pure: no clock, DOM, network or storage. Boundaries are enforced by ESLint.
- Storage goes through the `Repository<T>` port; each target provides an adapter. Platform features (AI, dictation) will follow the same pattern and degrade gracefully when absent.

## Consequences

- Moving to a new platform means writing adapters, not rewriting logic.
- Data does not sync between targets automatically; choosing where the data lives long-term is a future decision.
