---
title: "Requirement: REQ-1204 - Framework error envelopes"
summary: "The portal, the receiver, the BFF, and the dispatcher answer a bad URL, a long path part, and an unknown path in their own error envelope with nosniff."
status: "active"
version: "0.11.0"
---
# Requirement: REQ-1204 - Framework error envelopes

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Source:** US-004
**Priority:** must-have

## User Story

As a partner developer, I get each service's error envelope for a bad URL or a long path part.

## Functional Requirements

- This requirement fixes probe findings C3, C4, and C5, the remaining items of backlog entry 0000052.
- `partner-portal`, `partner-receiver`, and `partner-bff` each pass a `frameworkErrors` handler to Fastify, as ADR-0032 sets. Fastify calls it before any route or hook runs.
- In those three services the handler maps each router error to the service envelope `{ "error": { "code", "message" } }`:
  - a bad URL, such as a broken percent code, gets 400 `VALIDATION_ERROR` with "The request cannot be read."
  - a path part over the parameter limit gets 404 `NOT_FOUND` with "The route does not exist.", never 414
  - any other router error gets 500 `INTERNAL_ERROR`, and its log line names the error code only
- `webhook-dispatcher` adopts the `core-api` error envelope, as ADR-0032 sets. A bad URL gets 400 `VALIDATION_ERROR` with "The request cannot be read.". An unknown path gets 404 `NOT_FOUND` with "No such route.".
- Every reply above carries `x-content-type-options: nosniff` and `content-type: application/json`. No body or log line holds the raw path.
- Every other reply of the portal, the receiver, and the BFF carries `x-content-type-options: nosniff` too, set by a root `onSend` hook (security finding S-006).
- The parameter limits stay as they are: 100 characters in the portal, and 1024 in the receiver and the BFF.
- `GET /v1/events/{id}` in `src/partner-receiver/openapi.yaml` and `GET /v1/webhooks/{id}` in `src/partner-bff/openapi.yaml` gain a `400` reply that points to the existing `BadRequest` response. Each contract moves to version 0.11.0. `plan/current/openapi-spec.yaml` holds both contracts.
- Each service holds its unit test at `tests/unit/test-req-1204-framework-error-envelopes.test.ts` in its own workspace.

## Acceptance Criteria

- [ ] AC-1: A bad URL gets 400 in each envelope
  - Given a portal, a receiver, a BFF, and a dispatcher, each built in process
  - When a client sends `GET /%E0%A4%A` to each, and `GET /v1/endpoints/%E0%A4%A`, `GET /v1/events/%E0%A4%A`, and `GET /v1/webhooks/%E0%A4%A` to the matching service
  - Then each reply is 400 with code `VALIDATION_ERROR` in that service's envelope and `x-content-type-options: nosniff`
  - And no reply body holds `%E0%A4%A`
- [ ] AC-2: A long path part gets 404, never 414
  - Given the portal, the receiver, and the BFF
  - When a client sends `GET /v1/endpoints/ep_` with 150 more letters to the portal, and a path id of 1100 letters to `/v1/events/` and `/v1/webhooks/`
  - Then each reply is 404 with code `NOT_FOUND` and `x-content-type-options: nosniff`
  - And no reply body holds the path id
- [ ] AC-3: The dispatcher answers in the core-api envelope
  - Given a dispatcher built in process
  - When a client sends `GET /` followed by 150 letters, and `GET /health`
  - Then the first reply is 404 with body `{ "error": { "code": "NOT_FOUND", "message": "No such route." } }` and `x-content-type-options: nosniff`
  - And the second reply is 200 with `{ "status": "ok" }`

## Dependencies

- REQ-401, REQ-501, and REQ-505 for each service's error envelope.
- REQ-304 for the dispatcher liveness check.
- REQ-1101 and REQ-1105 for the `frameworkErrors` handlers in `core-api` and `partner-site`.
- ADR-0032 for the mapping and the dispatcher envelope.
