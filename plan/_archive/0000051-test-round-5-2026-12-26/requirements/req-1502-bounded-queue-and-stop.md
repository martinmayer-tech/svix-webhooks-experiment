---
title: "Requirement: REQ-1502 - Bounded queue and stop"
summary: "A hung SQS call fails with a log line, and each of the six services stops within 2 s and still answers the request in flight."
status: "active"
version: "0.14.0"
---
# Requirement: REQ-1502 - Bounded queue and stop

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Source:** US-002
**Priority:** must-have

## User Story

As an operator, I see a hung queue call fail in the log, and every service stops within 2 s. No process needs a `SIGKILL`.

## Functional Requirements

- This requirement fixes probe finding B1 and the stop wait of backlog 0000055 (ADR-0041).
- Each SQS call takes its own abort signal and races it. The race bounds a stalled body and a stalled credential lookup.
- A receive may take `SQS_WAIT_SECONDS` plus 5 s. A delete may take 5 s.
- A call over its limit rejects with a fixed message that names no address and no token.
- `QueueApi.receive` gains an optional third argument, the stop signal. An existing fake queue needs no change.
- `Consumer.stop()` aborts an open receive and the 1 s error wait. It logs no error for an abort that the stop caused.
- `stop()` never aborts a batch that `receive` has returned. That batch keeps its sends and deletes.
- Each of the six services gains `src/stop-rule.ts`, and `buildApp` calls it on the Fastify instance.
- Once a stop starts, the stop rule sets `Connection: close` on the last reply that each socket owes. `return503OnClosing` is `false`.
- It tracks open replies per socket from the server `request` event. After 250 ms with none open, it closes every socket.
- After 8 s, it closes every socket. No timer keeps the process alive.
- The 2 s bound holds with no request open, no batch in hand, an empty outbox, and tracing off or its collector up.
- Each stop test calls `app.listen` on port 0 and then `app.close`. The path is `src/{component}/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts`.

## Acceptance Criteria

- [ ] AC-1: A hung SQS call fails and polling goes on
  - Given a loopback listener that accepts each socket and never answers, and `SQS_WAIT_SECONDS` of 0
  - When the consumer polls it
  - Then one `poll failed, retrying` line appears within 6 s, and a second receive follows
  - And a receive limit for a 20 s wait is 25 s, so an empty 1 s poll logs no error
- [ ] AC-2: A stop ends an open receive and keeps the batch
  - Given a consumer with an open receive on the same listener
  - When the test calls `stop()`
  - Then it resolves within 1 s with no error line
  - And a consumer stopped during a send still deletes each sent message before `stop()` resolves
- [ ] AC-3: Each service stops within 2 s and answers the open request
  - Given each of the six apps on port 0 with one idle keep-alive socket and one socket that sent nothing
  - When the test calls `app.close()`
  - Then it resolves within 2000 ms
  - And a request held open across the close gets its full reply with `Connection: close`

## Dependencies

- REQ-302 and REQ-304 for the poll loop and the clean stop.
- ADR-0010 for the outbox drain, which runs after the last reply.
- ADR-0041 for the limits and the stop rule.
