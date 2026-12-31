---
title: "ADR 0053: each customer and order has one partner, and its events go there only"
summary: "Customers, orders, and their events carry partnerId. The dispatcher sends an owned event to that partner and a catalogue event to all."
status: "accepted"
component: "webhook-dispatcher"
version: "0.21.0"
---
# ADR-0053 - Each customer and order has one partner, and its events go there only

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Component:** webhook-dispatcher
**Decided by:** agent
**File:** `docs/adr/0053-one-owner-per-record.md`
**Date:** 2026-12-31T06:39:31Z

## Context

ADR-0014 sends every event to every partner. That suits a shared catalogue. It also shows the customers and orders of one partner to all others.

## Decision

- A customer holds `partnerId`, the id that the portal gave the partner. An order copies it from its customer. No update changes it.
- The event envelope of the five customer and order types requires `partnerId`. The six catalogue types refuse it.
- The dispatcher sends an owned event to the application with that id, and a catalogue event to every application.
- The dispatcher fails closed. It refuses an owned event with no `partnerId`. If no application has the id, the event reaches nobody, and one error line names it.
- The validator refuses an envelope whose `partnerId` differs from the one in its record.
- Products and categories stay shared.
- An email is unique within one partner, so a 409 tells a partner nothing about the others.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A Svix channel for each partner | No change in the dispatcher | The partner sets the channels of its endpoint | The receiver of the data would control the filter |
| Find the owner in the dispatcher | No event change | A delete event holds an id only, and the dispatcher would read data that `core-api` owns | It breaks the data ownership rule |
| Make `partnerId` optional | No client changes | An event with no owner reaches everybody or nobody | A silent gap is worse than a 400 |
| Give products an owner too | Full separation | No partner in the north star sells its own products | Nobody asked for it |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | One field on two records, and one rule on email |
| api-events | One required field in five schemas |
| webhook-dispatcher | One rule in the sender, and one log line |
| partner-receiver, partner-bff, partner-site | They pass the field on. No code changes |

## Consequences

**Positive:**
- A partner gets its own customer and order events only.
- An owned event costs one Svix message, whatever the partner count.

**Negative:**
- A client that creates a customer with no `partnerId` gets 400.
- The dispatcher refuses an owned event from before this change. Empty the outbox and the queue before the upgrade.
- An earlier dispatcher or receiver refuses the events of this version. Upgrade the receivers and the dispatcher before `core-api`.

**Risks:**
- `core-api` cannot check that a partner exists. The events of a mistyped id reach nobody.

## Related ADRs

- ADR-0009 - extends
- ADR-0014 - extends
