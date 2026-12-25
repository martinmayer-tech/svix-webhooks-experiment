---
title: "ADR 0039: raw HTTP client errors in each service envelope"
summary: "The site, the BFF, and the receiver pass a Fastify clientErrorHandler. Malformed raw HTTP gets 400 VALIDATION_ERROR in the service envelope, with nosniff, Connection close, and no echo."
status: "proposed"
component: "partner-site"
version: "0.13.0"
---
# ADR-0039 - Raw HTTP client errors in each service envelope

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Component:** partner-site
**Decided by:** agent
**File:** `docs/adr/0039-raw-http-client-errors-in-each-envelope.md`
**Date:** 2026-12-25T09:21:28Z

## Context

ADR-0032 maps router errors to each service envelope with `nosniff`. Node's HTTP parser fails some requests before Fastify routes them, though. Examples are a bad request line, a bad header byte, an oversized header, and a bad chunk.

Fastify answers these through its default `clientErrorHandler`. Round 4 found that the site, the BFF, and the receiver send Fastify's default 400 or 431 body (finding C3). The body has no envelope and no `nosniff`.

## Decision

- Each of `partner-site`, `partner-bff`, and `partner-receiver` passes a `clientErrorHandler` to `Fastify`.
- The handler writes a raw `HTTP/1.1 400 Bad Request` reply of type `application/json; charset=utf-8`.
- The reply carries `X-Content-Type-Options: nosniff`, `Connection: close`, and an exact `Content-Length`.
- The body is the service envelope with `VALIDATION_ERROR` and `The request cannot be read.`
- An oversized header gets 400 too, not 431. No contract lists 431, and ADR-0030 reads such faults as an unreadable request.
- An `ECONNRESET` error or a socket that cannot take a write gets no reply. The handler destroys the socket and never throws.
- The reply and the log never hold the raw request bytes. The BFF sends no CORS header here, since Node parsed no `Origin`.
- Each service keeps its own copy of the handler, as ADR-0032 sets.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Keep the Fastify default | No change | No envelope and no `nosniff` on these replies | It breaks the rule ADR-0032 sets for every error reply |
| Keep 431 for an oversized header in the envelope | Truer HTTP status | No contract lists 431, so a client meets an unlisted status | ADR-0030 maps unlisted framework statuses to 400 |
| A shared handler package | One copy | A new workspace package and a cross-component import | ADR-0032 keeps one copy per service |
| Add the handler to all six services | Even coverage | The probe found the fault in three services only | `core-api`, the dispatcher, and the portal stay for round 5 to probe |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-site | A client error handler in `src/app.ts` |
| partner-bff | A client error handler in `src/app.ts` |
| partner-receiver | A client error handler in `src/app.ts` |

## Consequences

**Positive:**
- Every error reply of the three services uses the service envelope and carries `nosniff`.
- No raw HTTP error echoes the request.

**Negative:**
- Three copies of a short handler need to stay in step.
- Node answers two faults before the handler runs (0000050 S-004). A bad `Expect` header gets a bare 417 with no envelope and no `nosniff`. A `CONNECT` request gets a closed socket and no reply. Neither reply echoes the request.

**Risks:**
- A Node change sends a new client error code that needs another status. The handler maps every code to 400, so the reply stays in the envelope.

## Related ADRs

- ADR-0032 - extends
- ADR-0030 - related-to

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
