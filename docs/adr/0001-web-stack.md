# 0001. Web stack: TypeScript + Vite, static build

> Inherited from Moss (archived), the project this codebase started from.

- Status: accepted
- Date: 2026-12-13

## Context

The app must run as a Claude artifact today, and could later become a website/PWA and an Android app. The stack should be mainstream, well documented and easy to review.

## Decision

- TypeScript in strict mode, built with Vite into a static bundle with relative paths (`base: './'`).
- Vitest for unit tests, ESLint (type-checked rules) and Prettier for consistency.
- `npm run check` is the single gate, run locally and in CI.
- The UI uses Preact (see ADR 0004).

## Consequences

- One build output serves every target: artifact, static hosting, Capacitor or a Trusted Web Activity.
- Strict typing and lint rules catch most mistakes before review.
