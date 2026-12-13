---
title: "ADR 0021: the receiver owns received events in a capped memory store"
summary: "partner-receiver owns the received events in a capped in-memory store. partner-bff owns no data and reads events only through the receiver read API with a read token. Each list reply carries counts over the whole store."
status: "accepted"
component: "partner-receiver"
version: "0.6.0"
---
# ADR-0021 - The receiver owns received events in a capped memory store

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Component:** partner-receiver
**Decided by:** agent
**File:** `docs/adr/0021-receiver-owns-events-in-memory.md`
**Date:** 2026-12-13T03:32:27Z

## Context

The receiver keeps each checked delivery, and the BFF serves those events to a site. One component must own the events. The north star allows no database besides the one Svix needs, and ADR-0004 keeps `core-api` data in memory. The design caps each BFF call at one receiver call. The BFF summary needs a total and a count per event type over the whole store. The receiver list returns at most 100 events per page, so one page can't hold those counts.

## Decision

- `partner-receiver` owns the received events. Only the receiver writes them.
- The store lives in memory. It keeps at most `RECEIVER_MAX_EVENTS` events, default 1000, from 1 to 100000. When it is full, the oldest event leaves first.
- A stored event holds `id` from `svix-id`, `eventId`, `eventType`, `occurredAt`, `receivedAt`, and `data`.
- The receiver indexes events by `svix-id` for the repeat check and for `GET /v1/events/{id}`.
- `partner-bff` owns no data. It reads events only through `GET /v1/events` and `GET /v1/events/{id}`, with `Authorization: Bearer {RECEIVER_READ_TOKEN}`.
- The read token holds 32 or more characters. The receiver compares SHA-256 digests with `timingSafeEqual`.
- Each `GET /v1/events` reply carries `stats`, with `total` and `byEventType` over the whole store, whatever the filter.
- The BFF summary makes one list call with `limit` 1. It takes the counts from `stats` and `lastReceivedAt` from the newest event.
- `nextCursor` is an opaque string. The receiver decodes it to a position in its receipt order.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| The BFF keeps its own copy of the events | Faster BFF reads | Two owners of one data set, and the copy drifts | One component owns each piece of data |
| A shared store both services open | No read API | Breaks the north-star limit on databases, and the BFF would write beside the receiver | The limit rules it out |
| An uncapped store | No event ever drops | Memory grows with each delivery until the process fails | The design sets a cap |
| The BFF summary pages through every event | No new reply field | Up to 1000 receiver calls for a full store of 100000 events | Breaks the one-call cost boundary in the design |
| A receiver summary route | A clean shape for counts | A route the design does not list | The design fixes the route set |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-receiver | Owns, caps, and serves the event store. Adds `stats` to each list reply |
| partner-bff | Reads through the receiver API only. Holds the read token server-side |

## Consequences

**Positive:**
- One owner and one write path for each event.
- The summary costs one receiver call at any store size.
- Memory stays bounded at the cap.

**Negative:**
- A receiver restart empties the store. Svix must resend to refill it.
- Each list reply counts the whole store, which costs one pass over at most 11 counters.
- An evicted `svix-id` no longer counts as a repeat.

**Risks:**
- A `stats` count drifts from the stored events. REQ-504 AC-3 and REQ-505 AC-1 check the counts.

## Related ADRs

- ADR-0004 - related-to
- ADR-0020 - depends-on
