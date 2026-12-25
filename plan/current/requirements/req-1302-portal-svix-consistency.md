---
title: "Requirement: REQ-1302 - Portal and Svix consistency"
summary: "The portal refuses the header names Svix refuses, undoes a half-done auth change or onboarding, and lists 502 on the event types route."
status: "active"
version: "0.12.0"
---
# Requirement: REQ-1302 - Portal and Svix consistency

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I get a clear error and a view that matches what Svix sends, so that a failed change hides nothing.

## Functional Requirements

- This requirement fixes probe findings B1, B2, B3, and B4.
- B1: the API key header check refuses nine more names that Svix v1.105.0 refuses. The names are `Age`, `Cache-Control`, `Content-Encoding`, `Content-Language`, `Content-Location`, `Expires`, `Pragma`, `Proxy-Authenticate`, and `Warning`.
- B1: the check also refuses the `x-amzn-` prefix. Together with the nine names, it covers the 11 names the probe found.
- B1: the check also refuses `Proxy-Connection`, `Http2-Settings`, `Max-Forwards`, and `Expect`. A proxy may drop or act on them (S-006).
- B1: the check ignores case, as it does today. The refusal is 400 `VALIDATION_ERROR` with the present reserved name message.
- B1: the refusal applies to `POST /v1/endpoints` and to `PUT /v1/endpoints/{id}/auth`. No Svix call runs.
- B2: an auth change writes the endpoint metadata first, then the headers (ADR-0036).
- B2: if the header write fails, the portal writes the old metadata back and returns 502 `UPSTREAM_ERROR`. Svix then still sends the old header, and the view shows the old type.
- B3: onboarding creates the Svix application, then writes its token hash. If the hash write fails, the portal deletes the new application and returns 502.
- B3: the Svix port gains `deleteApplication`, which calls the Svix SDK `application.delete`. The fake Svix in the unit tests gains it too.
- B2 and B3: a failed undo logs one error line `webhook service undo failed` with the operation and the Svix status. The reply stays 502. No secret or Svix text reaches the line.
- B4: `GET /v1/event-types` lists `502` with the `UpstreamError` response in `src/partner-portal/openapi.yaml`. The route keeps its reply.
- The portal contract moves to version 0.12.0. Nothing else in it changes.
- The unit test lives at `src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts`.

## Acceptance Criteria

- [ ] AC-1: Header names that Svix refuses get 400
  - Given a portal app with the fake Svix and one partner
  - When the partner sends `POST /v1/endpoints` with `apiKey` auth and each of the 11 probed header names, such as `Cache-Control` and `X-Amzn-Trace-Id`
  - Then each reply is 400 `VALIDATION_ERROR` with a detail whose `field` names `headerName`
  - And the fake Svix holds no endpoint
- [ ] AC-2: A failed second step undoes the first
  - Given a partner with an endpoint on `apiKey` auth with header `X-Partner-Key`, and a fake Svix that fails the next header write
  - When the partner sends `PUT /v1/endpoints/{id}/auth` with `bearer` auth
  - Then the reply is 502 `UPSTREAM_ERROR`, and the endpoint metadata and headers stay as they were
  - And an onboarding whose token hash write fails gets 502 and leaves no new application in the fake Svix
- [ ] AC-3: The event types route lists its 502
  - Given a partner token and a fake Svix that goes down after the token check
  - When the partner sends `GET /v1/event-types` while the fake Svix is down
  - Then the reply is 502 `UPSTREAM_ERROR`, and the contract lists 502 for `listEventTypes`

## Dependencies

- REQ-402, REQ-403, and REQ-404 for onboarding, the token check, and endpoint auth.
- ADR-0018 for the endpoint auth headers, extended by ADR-0036.

## Input Validation

- [ ] Input source: the `auth.headerName` field of `POST /v1/endpoints` and `PUT /v1/endpoints/{id}/auth`
- [ ] Allowed character pattern: `^[A-Za-z][A-Za-z0-9-]{0,63}$`, outside the reserved names and prefixes
- [ ] maximum length: 64 characters, as today
- [ ] Failure behaviour: 400 `VALIDATION_ERROR` with one detail that names the field
- [ ] Logging policy: raw value not logged
