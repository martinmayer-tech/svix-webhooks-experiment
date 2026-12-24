---
title: "ADR 0032: framework errors in each service envelope, and the dispatcher adopts the core-api envelope"
summary: "The portal, the receiver, and the BFF map router errors to their own envelope: 400 for a bad URL and 404 for a long path part. The dispatcher answers in the core-api envelope. Two id read routes gain a 400 reply."
status: "proposed"
component: "webhook-dispatcher"
version: "0.11.0"
---
# ADR-0032 - Framework errors in each service envelope, and the dispatcher adopts the core-api envelope

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Component:** webhook-dispatcher
**Decided by:** agent
**File:** `docs/adr/0032-framework-errors-in-each-service-envelope.md`
**Date:** 2026-12-24T11:59:41Z

## Context

Round 2 found that Fastify answers router errors with its own body in four services. The body echoes the raw path and has no `nosniff` (finding C3). A path part over the parameter limit gets 414, which no contract lists (C4). The dispatcher has no envelope at all, so an unknown path gets Fastify's default 404 (C5). Round 1 fixed the same faults in `core-api` (ADR-0030) and `partner-site` (REQ-1105).

Fastify sends these errors to the `frameworkErrors` option, not to the error handler. The receiver `GET /v1/events/{id}` and the BFF `GET /v1/webhooks/{id}` list no 400.

## Decision

- Each of the portal, the receiver, and the BFF passes a `frameworkErrors` handler. A bad URL gets 400 `VALIDATION_ERROR`. A path part over the limit gets 404 `NOT_FOUND`. Any other router error gets 500 `INTERNAL_ERROR`.
- The dispatcher adopts the `core-api` envelope `{ "error": { "code", "message" } }`. It gains a `frameworkErrors` handler, an error handler, and a not-found handler.
- Every such reply sets `nosniff` itself and never echoes the raw path.
- Every other reply of the portal, the receiver, and the BFF carries `nosniff` too. A root `onSend` hook in each sets it, as the dispatcher does. Fastify skips `onSend` for a router error, so the router error handlers keep their own header (security finding S-006).
- The two id read routes gain a `400` reply that points to the existing `BadRequest` response. This departs from the brief, which said no contract gains a status.
- Each service keeps its own copy of the handler. No shared package appears.
- The run names its new terms in the glossary: router error, private host, oversized entry, and decimal page number.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Answer a bad URL with 404, as the site does | No contract edit | A bad URL on a list route reads as a missing route, and the portal contract already lists 400 | The site lists only 404, but these services list 400 |
| Keep 414 and add it to each contract | Keeps Fastify's status | Three contracts gain a status no client expects | 404 already fits, because no record has such an id |
| A shared error package for all services | One handler in one place | A new package and a build link across five services | ADR-0020 keeps each pair apart, and each handler is a few lines |
| Set `nosniff` on router error replies only | Smallest change | Ordinary 400, 401, 404, and 502 replies stay without the header | S-006 asks for the header on every reply, and one `onSend` hook covers them |
| A dispatcher envelope of its own | No tie to `core-api` | A sixth envelope shape for one liveness route | Backlog 0000043 asks for the `core-api` shape |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal, partner-receiver, partner-bff | One router error handler each. The receiver and BFF contracts move to 0.11.0 |
| webhook-dispatcher | An error envelope for the first time |

## Consequences

**Positive:**
- Every router error reply of the four services matches its contract and carries `nosniff`.
- Every reply of the portal, the receiver, and the BFF carries `nosniff`, whatever its status.
- No reply echoes a raw path.

**Negative:**
- The handler lives in six services, so a change to the mapping touches six files.
- Two contracts gain a status, against the brief.

**Risks:**
- A future Fastify version may rename its router error codes. Each test pins the reply by status and body, so a rename fails the suite.

## Related ADRs

- ADR-0030 - extends
- ADR-0020 - related-to
- ADR-0002 - depends-on
