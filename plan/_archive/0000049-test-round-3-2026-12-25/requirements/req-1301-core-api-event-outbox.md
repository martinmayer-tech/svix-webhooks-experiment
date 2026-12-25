---
title: "Requirement: REQ-1301 - core-api event outbox"
summary: "The core-api docs state that a retried entry may arrive after later entries, a timed-out close logs every dropped event, and each event carries its record's write time."
status: "active"
version: "0.12.0"
---
# Requirement: REQ-1301 - core-api event outbox

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I see every lost event in the log and each event's write time, so that I trust the event record.

## Functional Requirements

- This requirement fixes probe findings A1, A2, and A3.
- A1: the outbox keeps its retry rule. A partial `PutEvents` failure retries only the failed entries (ADR-0010).
- A1: the living `core-api` docs say that a retried entry may arrive after later entries. EventBridge keeps no order (ADR-0035).
- A1: `src/core-api/docs/data-contract.md`, `interface-contract.md`, and `risk.md` drop every claim that write order holds across a retry. The code comment in `src/core-api/src/events/outbox.ts` drops it too.
- A1: the archived REQ-1102 text stays as it is. ADR-0035 records the refined order claim.
- A2: `close()` counts the batch in flight as well as the queue. An aborted call adds its entries to the count.
- A2: one error line `event outbox closed with events left` carries `dropped` with the full count. No event counts twice.
- A2: the publish span of each dropped event ends with error status, once.
- A3: `newEvent` takes the write time from the route. A create event uses the record's `createdAt`. An update or status change uses its `updatedAt`.
- A3: a delete event uses `laterThan(updatedAt)` of the record, read in the route before the store delete (S-001).
- A3: the four routes `products`, `categories`, `customers`, and `orders` pass the time. No event shape changes.
- The unit test lives at `src/core-api/tests/unit/test-req-1301-core-api-event-outbox.test.ts`.

## Acceptance Criteria

- [ ] AC-1: A timed-out close logs every dropped event
  - Given an outbox whose `PutEvents` call hangs until aborted, with `closeTimeoutMs` 50
  - When 12 events join it, the first batch of 10 goes out, and `close()` runs
  - Then one error line `event outbox closed with events left` carries `dropped` 12
  - And each of the 12 publish spans ends once with error status
- [ ] AC-2: Each event carries its record's write time
  - Given a `core-api` app with a sink that keeps each event
  - When the client creates a product, sends 300 concurrent PATCH calls to it, and deletes it
  - Then the create event's `occurredAt` equals `data.createdAt`, and each update event's `occurredAt` equals its `data.updatedAt`
  - And the delete event's `occurredAt` is no earlier than the time read before the DELETE call and later than every update's `occurredAt`
- [ ] AC-3: The docs match the retry order
  - Given an outbox whose first call fails entry 0 of 3 and accepts entries 1 and 2
  - When the outbox flushes
  - Then EventBridge receives the entries in the order 1, 2, 0
  - And `src/core-api/docs/data-contract.md` says that a retried entry may arrive after later entries

## Dependencies

- REQ-003 and ADR-0010 for the outbox and its retry rule.
- REQ-1102 for the batch limits, and REQ-1202 for the size drop.
- ADR-0035 for the refined order claim and the event time.
