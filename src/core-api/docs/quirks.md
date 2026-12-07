# core-api: quirks

## Version holds

ADR-0006 holds three dev dependencies below their latest major.

| Library | Held at | Latest | Why | What lifts the hold |
|---------|---------|--------|-----|---------------------|
| `typescript` | 6.0.3 | 7.0.2 | `typescript-eslint` 8.75.0 needs a version below 6.1.0 | A `typescript-eslint` release that supports TypeScript 7 |
| `@playwright/test` | 1.63.0 | 1.65.2 | The cloud session's browser build matches 1.63.0 | A session image with a newer browser build |
| `@types/node` | 22.20.7 | 26.6.11 | The runtime is Node 22 | A move to a newer Node runtime |
