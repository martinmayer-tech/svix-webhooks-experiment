---
title: "Requirement: REQ-001 - Event schemas"
summary: "One JSON Schema per event type, the TypeScript types, and a validator in src/api-events."
status: "active"
version: "0.3.0"
---
# Requirement: REQ-001 - Event schemas

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Source:** US-001
**Priority:** must-have

## User Story

As a webhook consumer, I read one JSON Schema per event type, so that I can parse each payload.

## Functional Requirements

- A new workspace package `@svix-webhooks-experiment/api-events` lives at `src/api-events/`.
- `EVENT_TYPES` lists exactly 11 types: `product.created`, `product.updated`, `product.deleted`, `category.created`, `category.updated`, `category.deleted`, `customer.created`, `customer.updated`, `customer.deleted`, `order.created`, and `order.status-changed`.
- `src/api-events/schemas/{type}.schema.json` holds one JSON Schema (draft 2020-12) per type. Each schema describes the whole `Detail`: `id` (UUID), `type` (a `const` of the type), `occurredAt` (date-time), and `data`.
- `data` follows the type: `*.created` and `*.updated` carry the full resource as `core-api` returns it. `*.deleted` carries only `id`. `order.status-changed` carries `order`, `previousStatus`, and `status`.
- Each schema sets `additionalProperties: false` on the envelope and on `data`.
- `validateEvent(detail)` returns `{ valid: true }` or `{ valid: false, errors }`. An unknown `type` is invalid.
- The package exports a TypeScript type per event and an `ApiEvent` union.

## Acceptance Criteria

- [ ] AC-1: Eleven schemas
  - Given the `api-events` package
  - When a test reads `EVENT_TYPES` and the `schemas/` folder
  - Then both hold the same 11 types, and Ajv compiles each schema
- [ ] AC-2: Valid and invalid events
  - Given one valid sample event per type
  - When the test calls `validateEvent` on each, and on a copy with an extra `data` field
  - Then each sample is valid, and each copy is invalid with an error that names the field
- [ ] AC-3: Unknown type
  - Given a `Detail` with `type` set to `product.archived`
  - When the test calls `validateEvent`
  - Then the result is invalid

## Dependencies

- The resource shapes in `src/core-api/openapi.yaml`. REQ-002 checks each emitted event against these schemas.
