---
title: "ADR 0055: partners read and repeat their deliveries through the portal"
summary: "The portal reads attempts from Svix and asks Svix to send again. It keeps nothing and limits each replay."
status: "accepted"
component: "partner-portal"
version: "0.22.0"
---
# ADR-0055 - Partners read and repeat their deliveries through the portal

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0055-delivery-log-and-replay.md`
**Date:** 2026-12-31T07:09:33Z

## Context

Svix keeps each delivery attempt. A partner cannot see them, so an operator must look for each failed delivery.

## Decision

- The portal lists the attempts of one endpoint, newest first, with the response text cut to 1,000 characters.
- An attempt in Svix names no event type. The portal reads each message of the page to add the type and the event id.
- A retry sends one message to one endpoint again. A replay sends each message whose last attempt failed, from a date at most 14 days back.
- Svix accepts a send to a disabled endpoint and delivers nothing. The portal refuses it with 409.
- One endpoint takes one replay a minute, and one partner takes five.
- A failed manual attempt ends the automatic retries of its message in Svix. So a replay needs a newest attempt that arrived, and gets 409 without one.
- A connection fault shows one fixed text, so the log gives no hint about internal names (ADR-0050).
- Every call uses the partner id from the token, so a foreign id reads as an unknown one.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| The hosted Svix App Portal | No code | The open-source server has none | It needs the paid service |
| Store attempts in the portal | A longer history | A second copy of data that Svix owns | It breaks the data ownership rule |
| Hide the response text | No text from a partner host in the log | The partner cannot see why a delivery failed | It misses the point of the log |
| Replay delivered events too | A full rebuild after a data loss | Svix has no such call, and one mistake sends every event again | A retry covers single events |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | Three routes, one module, and one section of the page |

## Consequences

**Positive:**
- A partner finds and repairs a failed delivery with no operator.

**Negative:**
- A page of the log costs one Svix call for the list and one for each message.

**Risks:**
- A retry that fails also ends the automatic retries of its message. The page warns, and the partner can retry again.
- The response text of an internal host would reach a partner. The host check (ADR-0050) and the Svix subnet blocklist both stand before each send.

## Related ADRs

- ADR-0017 - related-to
- ADR-0050 - related-to
