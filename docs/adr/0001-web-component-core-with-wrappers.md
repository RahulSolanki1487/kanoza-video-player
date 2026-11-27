# 0001 — One Lit web component core with thin framework wrappers

Status: Accepted · 2026-11-27

## Context

Kinora must work in Angular, React and Vue apps, and also in plain HTML pages. Writing three native implementations would triple the work for every feature and bug fix.

## Decision

All player logic lives in one custom element, `<kinora-player>`, built with Lit (BSD-3-Clause). `@kinora/react`, `@kinora/angular` and `@kinora/vue` are thin wrappers (under ~100 lines each) that map props and events and add TypeScript types. React uses `@lit/react` `createComponent`, which also covers React 18.

## Alternatives considered

- **Three native builds:** idiomatic per framework, but three codebases to keep in step.
- **One framework first:** fast start, but the other two would be a rewrite later.
- **Wrap Video.js v10:** only HTML and React packages, its own skin system, and only GA since 1 Oct 2026.

## Consequences

- A feature lands once and ships to every framework.
- Server-side rendering frameworks must register the element client-side only.
- Wrappers must stay thin; anything framework-specific in the core is a bug.
