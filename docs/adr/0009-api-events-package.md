---
title: "ADR 0009: event schemas live in a shared api-events package"
summary: "A new src/api-events library owns the 11 JSON Schemas, their TypeScript types, and the validator for every consumer."
status: "accepted"
component: "api-events"
version: "0.3.0"
---
# ADR-0009 - Event schemas live in a shared api-events package

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Component:** api-events
**Decided by:** agent
**File:** `docs/adr/0009-api-events-package.md`
**Date:** 2026-12-08T20:45:02Z

## Context

The north star asks for 11 event types, each with its own payload shape. `core-api` produces the events. Roadmap row 4 consumes them in the Svix dispatcher, and row 6 parses them in `partner-receiver`. Each needs the same schema text and types.

## Decision

- A new workspace package, `@svix-webhooks-experiment/api-events`, lives at `src/api-events/`.
- It holds one JSON Schema (draft 2020-12) per type at `schemas/{type}.schema.json`. Each schema covers the whole `Detail`.
- The envelope is `id` (UUID), `type`, `occurredAt` (date-time), and `data`. Envelope and `data` both set `additionalProperties: false`.
- The EventBridge entry sets `Source` to `core-api` and `DetailType` to the event type.
- `*.created` and `*.updated` carry the full resource. `*.deleted` carries the `id` only. `order.status-changed` carries `order`, `previousStatus`, and `status`.
- The package exports `EVENT_TYPES`, one TypeScript type per event, the `ApiEvent` union, and `validateEvent`. It uses Ajv 8.20.0 with `ajv-formats` 3.0.1, as `core-api` does.
- The package owns no data and runs no service.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Schemas inside `core-api` | One package less | Row 4 and row 6 would import from a service | A consumer must not depend on a producer's code |
| Event schemas in `openapi.yaml` under `webhooks` | One contract file | Ties consumers to the REST contract and its loader | The REST contract changes for reasons that don't touch events |
| Upload to the EventBridge schema registry | AWS-native discovery | Needs AWS in CI, and gives no TypeScript types | CI has no AWS access |
| Thin events that carry only ids | Small events | Each consumer calls back into `core-api` | Partners must parse each payload without a call back |

## Affected Components

| Component | Impact |
|-----------|--------|
| api-events | New library that owns the event contract |
| core-api | Imports the types and builds events that pass the schemas |
| Row 4 dispatcher | Registers the 11 types in Svix from `EVENT_TYPES` and the schemas |

## Consequences

**Positive:**
- One source of truth for the 11 payloads, checked by every consumer.
- Each `Detail` has an `id`, so a consumer can drop a repeat.

**Negative:**
- A resource change in `openapi.yaml` now needs a matching schema change in `api-events`.

**Risks:**
- The schemas drift from the REST shapes. Tests validate every emitted event against them.

## Related ADRs

- ADR-0003 - related-to
- ADR-0007 - related-to
- ADR-0010 - related-to
