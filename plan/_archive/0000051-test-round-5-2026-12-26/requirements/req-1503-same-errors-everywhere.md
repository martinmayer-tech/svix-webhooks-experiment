---
title: "Requirement: REQ-1503 - Same errors everywhere"
summary: "Every service answers malformed raw HTTP in its own envelope with nosniff, and 404 for an unknown route whatever the body."
status: "active"
version: "0.14.0"
---
# Requirement: REQ-1503 - Same errors everywhere

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Source:** US-003
**Priority:** must-have

## User Story

As a client, I get the envelope for raw HTTP errors and 404 for an unknown route from every service. One error reader then serves them all.

## Functional Requirements

- This requirement fixes probe finding B2 in `core-api`, `webhook-dispatcher`, and `partner-portal`.
- It also fixes B5 in `partner-portal`, `partner-bff`, and `partner-receiver` (ADR-0043).
- The three B2 services pass a `clientErrorHandler` to `Fastify`, as ADR-0039 sets for the other three.
- The raw reply is 400 `VALIDATION_ERROR` with `The request cannot be read.`, `nosniff`, `Connection: close`, and an exact `Content-Length`.
- An oversized header gets the same 400, not 431.
- Node answers a missing `Host` header with an empty 400. The three turn that check off and answer it in a first `onRequest` hook.
- In `core-api`, the `Host` hook runs before the key check. It sets `nosniff` itself, since `core-api` has no hook for that header.
- The portal, the BFF, and the receiver gain an `onRequest` hook that checks `request.is404` and sends the present 404 envelope.
- In the BFF and the receiver, that hook comes after the `Host` hook. The CORS and `nosniff` hooks still apply.
- A known receiver route keeps 413 for a body over 256 KiB.
- No reply and no log line holds the raw request bytes.
- Each test lives at `src/{component}/tests/unit/test-req-1503-same-errors-everywhere.test.ts`.

## Acceptance Criteria

- [ ] AC-1: Raw HTTP errors come in the envelope
  - Given `core-api`, the dispatcher, and the portal, each on port 0
  - When a client sends a bad request line, a bad header byte, a 20000-byte header, a bad chunk, and a request with no `Host`
  - Then each reply is 400 with `nosniff`, `Connection: close`, and the service envelope
  - And no reply holds the request bytes
- [ ] AC-2: An unknown route gets 404 for any body
  - Given the portal, the BFF, and the receiver
  - When a client sends `{bad`, an empty JSON body, and a 2 MB body to an unknown route
  - Then each reply is 404 `NOT_FOUND` with `nosniff`
- [ ] AC-3: A known route keeps its reply, and a broken socket gets none
  - Given the same services
  - When a client sends a 300 KiB body to `POST /webhooks`
  - Then the receiver still answers 413 `PAYLOAD_TOO_LARGE`
  - And each new client error handler, given a socket it cannot write to, writes nothing, destroys the socket, and never throws

## Dependencies

- REQ-1401 and REQ-1405 for the same rules in the other services.
- ADR-0032, ADR-0039, and ADR-0043.
