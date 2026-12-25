---
title: "Requirement: REQ-1405 - Raw HTTP errors"
summary: "The site, the BFF, and the receiver answer malformed raw HTTP with 400 in their own envelope, with nosniff and no echo of the request."
status: "active"
version: "0.13.0"
---
# Requirement: REQ-1405 - Raw HTTP errors

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Source:** US-005
**Priority:** must-have

## User Story

As a client, I get each service's own envelope and `nosniff` for malformed raw HTTP, so that no error reply differs from the contract shape.

## Functional Requirements

- This requirement fixes probe finding C3 in `partner-site`, `partner-bff`, and `partner-receiver`.
- Each of the three passes a `clientErrorHandler` to its `Fastify` call in `src/app.ts` (ADR-0039).
- Node sends a client error before Fastify routes the request. Examples are a bad request line, a bad header byte, an oversized header, and a bad chunk.
- The handler writes one raw reply: status `400 Bad Request` and type `application/json; charset=utf-8`.
- The reply also carries `X-Content-Type-Options: nosniff`, `Connection: close`, and a `Content-Length` that matches the body.
- The body is the service envelope with code `VALIDATION_ERROR` and message `The request cannot be read.`
- An oversized header gets the same 400 reply, not 431, since no contract lists 431.
- The reply never holds any part of the request, and the handler writes no log line with the raw bytes.
- An `ECONNRESET` error, or a socket that can no longer take a write, gets no reply. The handler destroys the socket and never throws.
- Each service keeps its own copy of the handler, as ADR-0032 sets for router errors.
- Each test lives at `src/{component}/tests/unit/test-req-1405-raw-http-errors.test.ts`. It listens on port 0 on loopback and sends raw bytes over a socket.

## Acceptance Criteria

- [ ] AC-1: The site answers raw HTTP errors in its envelope
  - Given a site app that listens on an ephemeral loopback port
  - When a client sends `GET /health HTTP/9.9 extra`, a header with byte `0x01`, and a 20000-byte header, each on its own socket
  - Then each reply is 400 with `nosniff`, `Connection: close`, and body `{"error":{"code":"VALIDATION_ERROR","message":"The request cannot be read."}}`
  - And no reply body holds `HTTP/9.9`, `extra`, or the header bytes
- [ ] AC-2: The BFF and the receiver answer in their envelopes
  - Given a BFF app and a receiver app, each on an ephemeral loopback port
  - When a client sends the same three raw requests, and a `POST /webhooks` with a bad chunk to the receiver
  - Then each reply is 400 `VALIDATION_ERROR` with `nosniff` and `Connection: close`, in the service envelope
- [ ] AC-3: A broken socket gets no reply and no throw
  - Given each of the three handlers and a fake socket whose `writable` is false
  - When the handler runs with an `ECONNRESET` error and then with a parse error
  - Then the fake socket gets no write and one destroy for each call, and no call throws

## Dependencies

- ADR-0032 for the router errors in each envelope, extended by ADR-0039.
- REQ-1105 and REQ-1204 for the site, BFF, and receiver error envelopes.
