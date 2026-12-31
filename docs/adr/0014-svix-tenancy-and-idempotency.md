---
title: "ADR 0014: one Svix application per partner, with fan-out and eventId idempotency"
summary: "The dispatcher sends each event to every Svix application, with eventId set to Detail.id, and counts 409 as sent."
status: "accepted"
component: "webhook-dispatcher"
version: "0.4.0"
---
# ADR-0014 - One Svix application per partner, with fan-out and eventId idempotency

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Component:** webhook-dispatcher
**Decided by:** agent
**File:** `docs/adr/0014-svix-tenancy-and-idempotency.md`
**Date:** 2026-12-12T03:12:49Z

## Context

Svix scopes messages and endpoints to an application. Partners must not see each other's endpoints, and row 5 lets each partner manage their own. Delivery from SQS is at least once (ADR-0010, ADR-0013), so the same event can reach the dispatcher twice.

## Decision

- Each partner is one Svix application, with the partner id as `uid`. Row 5 creates them.
- Svix owns applications, event types, endpoints, and messages in its PostgreSQL. The dispatcher writes them through the Svix API only and keeps no copy.
- The dispatcher lists every application once per batch and creates one message per event in each.
- The message sets `eventType` to `detail.type`, `eventId` to `detail.id`, and `payload` to `detail`. The idempotency key is `detail.id`.
- A 409 from a message create counts as sent. A P1 probe against Svix server v1.105.0 returned 409 for a repeat `eventId`.
- At start the dispatcher upserts the 11 event types with their schemas: create, then update on 409.
- Endpoint filters on event type decide which partner endpoint gets what. The dispatcher doesn't filter.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| One application for all partners | One send per event | Partners share one portal and see each other's endpoints | Breaks partner isolation |
| A partner list in the dispatcher | No list call per batch | A second owner for partner data | Svix already owns the applications |
| Svix broadcast or channels | One call per event | Broadcast isn't in the open-source server API. Channels still live inside one application | Not available or not isolating |
| Dispatcher-side dedupe store | Works without Svix help | Needs a database or loses state on restart | Svix `eventId` gives it for free |

## Affected Components

| Component | Impact |
|-----------|--------|
| webhook-dispatcher | Fan-out sender and event type registry |
| partner-portal (row 5) | Creates one application per partner |

## Consequences

**Positive:**
- Each partner sees only their own endpoints and messages.
- A repeat event never creates a second webhook.

**Negative:**
- Each event costs one Svix call per partner.
- A failure for one partner makes SQS resend the event to all, which Svix then refuses with 409.

**Risks:**
- The list call grows with partner count. The risk register tracks it as R-007.

## Related ADRs

- ADR-0010 - related-to
- ADR-0013 - related-to

## Revision

2026-12-31: ADR-0053 narrows the fan-out. A customer or order event goes only to the application of its partner. A product or category event still goes to every application.
