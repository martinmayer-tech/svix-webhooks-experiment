---
title: "ADR 0006: Support libraries and version holds"
summary: "Adds ajv, ajv-formats, and @eslint/js, and holds TypeScript, Playwright, and Node types below their latest majors."
status: "proposed"
component: "core-api"
version: "0.1.0"
---
# ADR-0006 - Support libraries and version holds

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0006-support-libraries-and-version-holds.md`
**Date:** 2026-12-07T22:40:26Z

## Context

The design approves `fastify`, `yaml`, `typescript`, `tsx`, `vitest`, `@playwright/test`, `eslint`, `typescript-eslint`, and `@types/node`. The system API tests must validate response bodies against the contract, which needs a validator outside Fastify. The ESLint flat config needs the core rule set. Three approved packages can't take their latest major.

## Decision

- Add `ajv` 8.20.0 and `ajv-formats` 3.0.1 as dependencies of `core-api`. The system API tests use them to validate responses. The `core-api` request validator uses them at runtime, so the validator checks bodies with no type coercion (see REQ-003).
- Add `@eslint/js` 10.0.1 for the recommended rule set.
- Hold `typescript` at 6.0.3. `typescript-eslint` 8.75.0 needs a version below 6.1.0, and TypeScript 7.0.2 is the latest.
- Hold `@playwright/test` at 1.63.0. The session's browser build matches 1.63.0, and 1.65.2 is the latest.
- Hold `@types/node` at 22.20.7. The runtime is Node 22, and 26.6.11 types would allow APIs it lacks.
- `src/core-api/docs/quirks.md` records each hold and what lifts it.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| TypeScript 7 with no type-aware lint | Latest compiler | Loses type-aware lint rules | Lint quality matters more for the proof |
| Playwright 1.65.2 with a browser download | Latest | The session must download a browser, which the host advises against | The installed build works |
| Validate responses with Fastify serializers | No new library | Serializers drop extra fields instead of failing | Hides contract drift |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Runtime dependencies `ajv` and `ajv-formats` |

## Consequences

**Positive:**
- Response validation catches contract drift.
- A body of the wrong type fails validation instead of passing as a coerced value.

**Negative:**
- Three packages sit below their latest major until the holds lift.

**Risks:**
- A security fix lands only in a newer major. The P3 audit shows it.

## Related ADRs

- ADR-0002 - extends
- ADR-0003 - related-to

## Revision

The P3 library audit found `ajv` used directly on the TypeScript avoid list, which prefers `zod`. The schemas come from the OpenAPI contract as JSON Schema, and `zod` doesn't validate JSON Schema. `src/core-api/docs/quirks.md` records the exception and its re-evaluation trigger.
