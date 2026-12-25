---
title: "ADR 0035: core-api event order and event time"
summary: "The outbox keeps write order in its queue only. A retried entry may reach EventBridge after later entries. Each event carries its record's write time, and a timed-out close counts the batch in flight."
status: "accepted"
component: "core-api"
version: "0.12.0"
---
# ADR-0035 - core-api event order and event time

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0035-core-api-event-order-and-event-time.md`
**Date:** 2026-12-25T02:26:48Z

## Context

ADR-0010 says a write and its event stay in order. It also retries only the failed entries of a partial `PutEvents` failure. The round 3 probe failed entry 0 of 3, and EventBridge received 1, 2, 0 (finding A1). REQ-1102 and the `core-api` docs claim that order holds across batches.

EventBridge itself keeps no order between entries. Consumers drop repeats by `Detail.id`, and each event names its own time.

Each event takes `new Date()` when the route builds it. A record's `updatedAt` moves 1 ms past the last value under load, so the two times drift apart (finding A3). A timed-out `close()` counts only the queue, so an aborted batch of 10 leaves no log line (finding A2).

## Decision

- The outbox keeps write order in its queue. It makes no promise about the order in which EventBridge or a consumer sees the entries.
- A partial failure still retries only the failed entries. A retried entry may arrive after later entries.
- This refines the order claim of ADR-0010. Its other rules stand.
- `newEvent` takes the write time from the route. A create uses `createdAt`, and an update or status change uses `updatedAt`. A delete uses `laterThan` of the record's `updatedAt`, so it sorts after every write to that record (S-001).
- `close()` counts the batch in flight with the queue. One error line carries the full `dropped` count, and each event counts once.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Hold later entries until the retry succeeds | Order holds at the bus for one process | One bad entry stalls every later event for up to 5 tries. EventBridge still keeps no order between calls | It buys a promise the bus breaks anyway |
| Resend the whole batch on a partial failure | Entries stay together | Every accepted entry arrives twice, and order still breaks at the bus | It adds repeats and fixes nothing |
| Keep `new Date()` at build time | No route change | The event time can differ from the record time by hundreds of milliseconds | Both claim to be the write time |
| Let the store return a separate event time | One clock read | A second time field beside `createdAt` and `updatedAt` | The record already holds the write time |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Docs drop the cross-batch order claim. Routes pass the write time. `close()` counts the batch in flight |
| webhook-dispatcher | No change. It already drops repeats by `Detail.id` and keeps no order |

## Consequences

**Positive:**
- The docs match what EventBridge and the outbox do.
- An event's `occurredAt` equals its record's write time, so a consumer can match the two.
- A timed-out close logs every event it drops.

**Negative:**
- A consumer that needs order must sort by `occurredAt` itself.
- Two creates in the same millisecond carry the same `occurredAt`, as their records do.

**Risks:**
- A consumer that trusted the old order claim may apply an older update last. No consumer in this repo does, and the dispatcher keeps no state per record.

## Related ADRs

- ADR-0010 - refines
- ADR-0034 - related-to

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
