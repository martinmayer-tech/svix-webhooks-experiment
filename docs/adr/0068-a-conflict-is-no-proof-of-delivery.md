---
title: "ADR 0068: a conflict is no proof of delivery"
summary: "The dispatcher checks each 409 from Svix, sends a forgotten message again, and keeps each event that it refuses."
status: "proposed"
component: "webhook-dispatcher"
version: "0.28.0"
---
# ADR-0068 - a conflict is no proof of delivery

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Component:** webhook-dispatcher
**Decided by:** agent
**File:** `docs/adr/0068-a-conflict-is-no-proof-of-delivery.md`
**Date:** 2026-12-31T15:03:29Z

## Context

Svix stores a message, and then puts it on its own queue. A stop between the two leaves a stored message that Svix never sends. The next try gets 409, and the dispatcher took that as sent (ADR-0013). In a trial with 1,000 partners, stops under load lost 46 of 143 events. No alarm and no queue showed it.

The dispatcher also deleted an event that failed its schema check, and one whose partner has no application (ADR-0053). Nobody could send such an event again.

## Decision

- On a 409, the dispatcher reads the endpoints of the application and the state of the message at each one.
- An endpoint needs the message if it is on, is older than the message, and takes that event type.
- With no try after a minute, the dispatcher asks Svix to resend the message to that endpoint. The same applies when the next automatic try is over 5 minutes late.
- Before that minute ends, the event stays on the queue, and Amazon SQS returns it later.
- Each endpoint gets one resend of an event in 30 minutes, also when the event returns for another partner.
- A message with a success, or with no automatic try left, needs nothing. The partner sees a failure in the delivery log.
- The dispatcher sends no idempotency key of its own. The event id already refuses a repeat, and a stored answer would hide a lost message.
- A refused event stays on the queue. After 20 tries, Amazon SQS moves it to the dead-letter queue, where the redrive steps find it.
- This amends ADR-0013, ADR-0049, and ADR-0053.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A new message with another id | Svix keeps its automatic tries | The `svix-id` differs, so a partner handles a repeat twice | The developer page tells partners to compare the `svix-id` |
| Keep each event until Svix shows a success | Covers a loss of the queue store too | Thousands of reads for each event on the normal path | The archive covers that loss (ADR-0069) |
| Send a refused event to the dead-letter queue at once | No repeated tries | One more setting and one more permission | Amazon SQS moves it with no code, and a version mismatch can end before the last try |

## Affected Components

| Component | Impact |
|-----------|--------|
| webhook-dispatcher | A repair step behind each 409, and fewer deletes |
| aws-hosting | The lost-events alarm covers core-api only. The failed-events alarm covers kept events |

## Consequences

**Positive:**
- A stop of Svix, its database, or its queue store loses no event that the dispatcher still holds.

**Negative:**
- A redelivered event costs two or three calls for each partner, not one.
- A partner can get a repeat from a slow Svix queue. The `svix-id` stays the same.

**Risks:**
- A resend that the partner refuses ends the automatic tries of that message. So a late try gets 5 minutes, and the partner can replay the message.

## Related ADRs

- ADR-0013 - amends
- ADR-0049 - amends
- ADR-0053 - amends
