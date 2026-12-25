---
title: "Requirement: REQ-1403 - Dispatcher robustness"
summary: "The dispatcher answers 404 for an unknown route before the body parser, and its poll loop logs any thrown value and keeps polling."
status: "active"
version: "0.13.0"
---
# Requirement: REQ-1403 - Dispatcher robustness

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I see the dispatcher answer 404 for unknown routes and keep polling after any receive error.

## Functional Requirements

- This requirement fixes probe finding A4 and the dispatcher half of A3.
- A3: an `onRequest` hook in the routes scope answers 404 `NOT_FOUND` with `No such route.` for a request that matches no route.
- A3: the hook runs before the body parser. A bad JSON body, a 2 MB body, or an unknown content type on an unknown route gets 404.
- A3: the reply keeps the `core-api` envelope and `nosniff`, as ADR-0032 sets. `GET /health` keeps its 200 reply.
- A4: the poll loop catch reads a message from any thrown value. An `Error` gives its `message`. Any other value gives `String(value)`, cut to 200 characters.
- A4: the loop logs one error line `poll failed, retrying` with that message, waits 1 s, and polls again, as REQ-302 sets.
- A4: a value whose `String` conversion throws gives the fixed text `unknown error`. The loop never ends on a thrown value while `stop()` has not run.
- The unit test lives at `src/webhook-dispatcher/tests/unit/test-req-1403-dispatcher-robustness.test.ts`.

## Acceptance Criteria

- [ ] AC-1: An unknown route gets 404 before the body parser
  - Given a dispatcher app
  - When the client sends `POST /nope` with body `{bad` and type `application/json`, then a 2 MB body, then type `foo/bar`
  - Then each reply is 404 `NOT_FOUND` with `nosniff`
  - And `POST /health` with body `{bad` gets the same reply it gets today
- [ ] AC-2: A non-Error rejection keeps the loop alive
  - Given a consumer whose first `receive` rejects with `undefined` and whose later calls return no message, with a fake sleep
  - When the consumer starts and the test waits for a second `receive`
  - Then the logger holds one error line `poll failed, retrying`, the fake sleep saw one wait of 1000 ms, and `receive` ran at least twice
  - And no unhandled rejection reaches the process
- [ ] AC-3: Odd thrown values give a safe message
  - Given a consumer whose `receive` rejects in turn with a string, a number, `null`, and an object whose `toString` throws
  - When the poll loop meets each one
  - Then each logged message is a string of at most 200 characters, the last is `unknown error`, and the loop keeps polling

## Dependencies

- REQ-302 for the poll loop and its 1 s wait.
- REQ-1204 and ADR-0032 for the dispatcher envelope and its not-found handler.
