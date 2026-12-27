---
title: "ADR 0048: core-api keeps its outbox in a local file"
summary: "Each waiting event sits in a JSON Lines file until the bus accepts it. A bus outage uses up no try."
status: "accepted"
component: "core-api"
version: "0.18.0"
---
# ADR-0048 - core-api keeps its outbox in a local file

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000060-durable-outbox
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0048-outbox-file.md`
**Date:** 2026-12-27T22:22:45Z

## Context

ADR-0010 keeps the outbox in memory, so a crash loses each waiting event. The drainer also drops an event after 5 failed calls, about 3 s into an outage. A real partner would miss those changes. The north star forbids any database besides the one Svix needs.

## Decision

- `EVENT_OUTBOX_FILE` names a JSON Lines file. `EVENTS_PUBLISHER=eventbridge` needs it.
- `enqueue` appends the event before the route answers, with no disk sync. A sent or dropped event gets a done line.
- The file goes to zero bytes when no event waits. Past 64 MB, `core-api` writes the waiting events to a fresh file and renames it.
- A start queues each event with no done line. It skips a damaged line, counts it in the log, and keeps a copy of the file.
- A Unix socket beside the file guards it against a second process. The system frees it when the process dies. The folder path must be under 80 bytes.
- A disk fault never fails a request. The event stays in memory, and `core-api` tries the file again every 5 s.
- A call that fails as a whole uses up no try. So does an entry with `InternalFailure`, `InternalException`, or `ThrottlingException`. The wait stays at 30 s at most. An entry that the bus refuses still drops after 5 tries.
- After a `ValidationException`, each event of the batch goes alone, so one bad entry blocks no other.
- This amends ADR-0010. Its limit of 10,000 events, its batches, and its at-least-once rule stand.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| `node:sqlite` in a file | Transactions and indexes | It is a database, and Node 22 marks it as experimental | The north star forbids it |
| Sync each append | Survives a power loss | Blocks every request for the time of a disk sync | A power loss also loses all other `core-api` data |
| A lock file with a process id | No socket | A container gives the same id to another process, so a crash can block the next start | A guard must never stop a restart |
| An optional setting | No running set-up breaks | An operator forgets it and loses events | The row asks for no loss |
| Send to a second queue on a fault | No local state | The same network carries it | It fails in the same outage |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Owns the file, the guard, and the retry rule |

## Consequences

**Positive:**
- A crash, a stop, or an outage loses no event below the limit.

**Negative:**
- Customer names and emails sit on disk while an event waits. Only the owner can read the file.
- A crash between a call and its done line sends an event twice.

**Risks:**
- A power loss can lose the last lines.
- A missing bus blocks the queue until an operator repairs it. Each failed call logs a line.

## Related ADRs

- ADR-0004 - related-to
- ADR-0010 - amends
- ADR-0035 - related-to
- ADR-0043 - extends

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
