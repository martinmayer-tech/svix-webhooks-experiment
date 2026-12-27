---
title: "ADR 0010: core-api owns an in-memory outbox with at-least-once delivery"
summary: "A write enqueues its event without waiting, and a drainer sends batches to EventBridge with bounded retries."
status: "accepted"
component: "core-api"
version: "0.3.0"
---
# ADR-0010 - core-api owns an in-memory outbox with at-least-once delivery

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0010-event-outbox.md`
**Date:** 2026-12-08T20:45:02Z

## Context

A write must not fail or slow down when EventBridge is slow or down. The north star forbids any database besides the one Svix needs. A write and its event must stay in order, and a short outage must lose no event.

## Decision

- `core-api` owns an in-memory outbox. No other component reads or writes it.
- A route enqueues the event after the store write and before the response. It never awaits the bus.
- A drainer sends up to 10 events per `PutEvents` call, in write order, with a 5 s call timeout.
- A thrown call retries the whole batch. A partial failure retries only the failed entries.
- Backoff starts at 200 ms and doubles. An event gets at most 5 tries. The drainer then logs its `id` and `type` at error level and drops it.
- The outbox holds at most 10,000 events. A full outbox drops the oldest and logs it.
- `app.close()` drains once more, with a 2 s limit.
- Delivery is at least once. Consumers drop repeats by `Detail.id`.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Await `PutEvents` in the route | No queue, and the client sees a failure | Each write waits on AWS. An outage fails writes that the store already holds | Breaks the 100 ms p95 target and the store-first order |
| Fire and forget with no retry | Least code | A short outage loses events | US-003 asks for retry |
| A durable outbox in a file or database | Survives a restart | The north star forbids a database, and ADR-0004 keeps data in memory | A local proof accepts the loss on a crash |
| Unbounded retries | No drop | A long outage grows memory without limit | A cap keeps the process healthy |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Owns the outbox and the drainer |
| Row 4 dispatcher | Must drop a repeat event by `Detail.id` |

## Consequences

**Positive:**
- Write latency stays independent of EventBridge.
- An outage shorter than the retry window of about 3 s loses no event.

**Negative:**
- A crash loses the queued events, as it loses all store data under ADR-0004.
- A consumer can see one event twice.

**Risks:**
- A long outage drops events after 5 tries. The error log names each one.

## Related ADRs

- ADR-0004 - related-to
- ADR-0009 - related-to
- ADR-0011 - related-to

## Revision

Refined by ADR-0035. The outbox keeps write order in its queue only. A retried entry may reach EventBridge after later entries.

## Revision

Amended by ADR-0048. A local file keeps the waiting events across a crash. A call that fails as a whole uses up no try.
