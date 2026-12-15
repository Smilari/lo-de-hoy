# 0004. Preact for the UI

> Inherited from Moss (archived), the project this codebase started from.

- Status: accepted
- Date: 2026-12-13

## Context

The interface will grow (task lists, the creature, the terrarium, goals, the weekly review). Plain DOM code tends to get tangled as screens multiply, and the codebase should stay approachable for other contributors if the project grows.

Options considered:

- **Preact**: React's component model and hooks in a few KB. React is the most widely known UI model, which makes help and contributors easy to find.
- **Svelte**: less code and built-in transitions, but a smaller ecosystem.
- **No framework**: zero dependencies, but more hand-written state and DOM handling.

## Decision

- Use Preact with hooks and TSX components in `src/ui/`.
- JSX is compiled by Vite from the TypeScript settings (`jsx: react-jsx`, `jsxImportSource: preact`). The official `@preact/preset-vite` plugin is not used: we do not need its extras (HMR refresh, prerendering) and it currently pulls in dependencies with known vulnerabilities.
- `eslint-plugin-react-hooks` checks the rules of hooks; `@testing-library/preact` tests components in jsdom.

## Consequences

- Page reloads instead of hot component refresh during development; acceptable at this size and revisitable later.
- Moving to React (e.g. for React Native) stays possible with limited changes, since the component model is the same.
