---
title: "ADR 0069: the bus keeps an archive of 14 days"
summary: "An operator replays a period after the queue store fails, and the dispatcher sends what is missing."
status: "accepted"
component: "aws-hosting"
version: "0.28.0"
---
# ADR-0069 - the bus keeps an archive of 14 days

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Component:** aws-hosting
**Decided by:** agent
**File:** `docs/adr/0069-event-archive-on-the-bus.md`
**Date:** 2026-12-31T15:03:29Z

## Context

The Valkey node holds each message that Svix has yet to send, and each waiting retry (ADR-0063). The dispatcher has deleted the event by then. A lost node loses all of them.

A drill found a second fault. When the node comes back empty, Svix logs `NOGROUP` and sends nothing until it starts again. It still takes each event, and its health check stays good.

ADR-0063 left the repair to the partner, but the delivery log shows no message that Svix never tried.

## Decision

- `system.yaml` adds an Amazon EventBridge archive for the events of `core-api`, with 14 days of retention. The dead-letter queue keeps events for as long.
- An alarm watches the Svix line `Error receiving task`. The queue store also sends its own notices to the alarm topic.
- The operator starts the hub task again, because Svix reads an empty queue only after a start. Then the operator replays the period of the fault to the dispatch rule.
- Each replayed event gets a 409 at each partner that has the message. The dispatcher then sends only what is missing (ADR-0068).
- This amends ADR-0063.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A second Valkey node with failover | No action by the operator | Twice the cost, and a copy that can lag | The archive also covers a fault of the dispatcher or of Svix |
| Amazon MemoryDB | Keeps each write | Another service, which no local test can stand in for | The agent has proof for Valkey only |
| An operator route that replays each endpoint | No AWS step | Svix replays failed messages only, not the ones that it never tried | It would miss the worst case |

## Affected Components

| Component | Impact |
|-----------|--------|
| aws-hosting | One archive, one alarm, three outputs, and the replay steps |

## Consequences

**Positive:**
- Any fault behind the bus has a repair for 14 days.

**Negative:**
- The archive holds customer names and emails for 14 days. AWS encrypts it.
- A replay shares the dispatch queue with live events, and delays them.
- After a restore of the database, each partner gets the events since the backup again, with another `svix-id`.

**Risks:**
- An operator who does not see the fault replays nothing. The alarm and the notices of the node ask for it.

## Related ADRs

- ADR-0063 - amends
- ADR-0068 - related-to
