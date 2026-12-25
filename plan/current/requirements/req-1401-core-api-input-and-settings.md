---
title: "Requirement: REQ-1401 - core-api input and settings"
summary: "core-api refuses a foreign charset and bad UTF-8 bytes, answers 404 for an unknown route before the body parser, and checks PORT and HOST as the other services do."
status: "active"
version: "0.13.0"
---
# Requirement: REQ-1401 - core-api input and settings

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I trust that `core-api` refuses unreadable text, binds to loopback, and names a bad setting, so that it keeps no altered record.

## Functional Requirements

- This requirement fixes probe findings A1, B1, and B2, and the `core-api` half of A3.
- A1: the JSON parser reads the body as bytes and decodes it with `new TextDecoder('utf-8', { fatal: true })`.
- A1: a byte run that is not valid UTF-8 gets 400 `VALIDATION_ERROR`, as an unreadable request.
- A1: after that refusal, the store keeps no record and the outbox gets no event.
- A1: the parser reads the `charset` parameter of `Content-Type`. It accepts no parameter, `utf-8`, and `utf8`, in any case (ADR-0040).
- A1: the parser strips quotes from the charset value, so `charset="utf-8"` passes too.
- A1: any other charset, such as `iso-8859-1`, `latin1`, or `utf-16`, gets the same 400 reply.
- A1: an empty body still reads as no body, as REQ-1101 sets.
- A3: an `onRequest` hook answers 404 `NOT_FOUND` with `No such route.` for a request that matches no route. It runs after the key check, so the body parser never runs.
- A3: an unknown path under `/api/v1/` with no valid key still gets 401 first, as today.
- B1: a new `src/core-api/src/settings.ts` exports `loadServerSettings(env)`. An unset or empty `HOST` reads as `127.0.0.1`, as ADR-0023 sets.
- B2: `PORT` takes the other services' rule. An unset or empty value reads as 3000. Any other value must match `^\d+$` and fall from 1 to 65535.
- B2: a bad `PORT` stops the start with exit code 1 and one line, `PORT must be a whole number from 1 to 65535.`
- B2: a listen failure, such as a used port, stops the start with exit code 1 and one line that begins `core-api failed to start:`. No stack trace prints.
- The key check in `server.ts` keeps its place before the settings check.
- The unit test lives at `src/core-api/tests/unit/test-req-1401-core-api-input-and-settings.test.ts`.

## Acceptance Criteria

- [ ] AC-1: Unreadable text gets 400
  - Given a `core-api` app with a sink that keeps each event
  - When the client posts a Latin-1 customer body with `charset=iso-8859-1`, and then a body with bytes `0xff 0xfe` and no charset
  - Then each reply is 400 `VALIDATION_ERROR`, the customer list stays empty, and the sink holds no event
  - And a UTF-8 body with `charset=UTF-8` or `charset=utf8` still gets 201
- [ ] AC-2: An unknown route gets 404 before the body parser
  - Given a `core-api` app
  - When the client sends `POST /nope` with body `{bad` and type `application/json`, and the same with a valid key to `POST /api/v1/nope`
  - Then each reply is 404 `NOT_FOUND`
  - And `POST /api/v1/nope` with no key still gets 401
- [ ] AC-3: Settings follow the shared rules
  - Given `loadServerSettings` and a port that a test listener holds
  - When the test reads `HOST` as empty, `PORT` as `0`, `abc`, or `65536`, and starts `src/server.ts` on the held port
  - Then the host reads `127.0.0.1`, each bad `PORT` throws the named message, and the start exits 1
  - And the start output holds one `core-api failed to start:` line and no stack trace

## Dependencies

- REQ-1101 for the empty body rule and the 400 envelope.
- ADR-0023 for the loopback default and ADR-0030 for the unreadable request mapping.
- ADR-0040 for the charset and settings rules.

## Input Validation

- [ ] Input source: the request body and its `Content-Type` charset, and the `PORT` and `HOST` env vars
- [ ] Allowed character pattern: a body of valid UTF-8 bytes, a charset of `utf-8` or `utf8`, and a `PORT` matching `^\d+$`
- [ ] maximum length: the 1 MiB body limit stays, and `PORT` falls from 1 to 65535
- [ ] Failure behaviour: 400 `VALIDATION_ERROR` for a body, and exit code 1 with one line for a setting
- [ ] Logging policy: raw value not logged
