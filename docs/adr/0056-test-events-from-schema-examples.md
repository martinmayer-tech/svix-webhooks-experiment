---
title: "ADR 0056: a test event is the example of its event schema"
summary: "Each event schema holds one example. Svix sends it to one endpoint when a partner asks for a test event."
status: "proposed"
component: "api-events"
version: "0.22.0"
---
# ADR-0056 - A test event is the example of its event schema

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Component:** api-events
**Decided by:** agent
**File:** `docs/adr/0056-test-events-from-schema-examples.md`
**Date:** 2026-12-31T07:09:33Z

## Context

A partner wants to check an endpoint before a real event arrives. Svix can send an example to one endpoint, but only if the event schema holds one.

## Decision

- Each of the 11 event schemas holds one entry in `examples`. A test validates it.
- An example uses fixed ids and names that begin with `Example`, so a partner can tell it from a real event.
- The example of an owned event names the partner `app_example`. No real partner has this id.
- Svix delivers nothing if the endpoint does not take the event type. The portal refuses that call with 400.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| The portal creates a message | Fresh ids each time | Every endpoint of the partner gets it, and the dispatcher owns messages | One component owns each piece of data |
| `core-api` makes a test record | A real event | The test data stays in the store, and a catalogue event reaches every partner | It is no test for one partner |

## Affected Components

| Component | Impact |
|-----------|--------|
| api-events | One example in each schema |
| webhook-dispatcher | None in code. It registers each schema at its start |
| partner-portal | One route |

## Consequences

**Positive:**
- A test event passes the same schema check as a real one.

**Negative:**
- Each test event of one type has the same body. Only the `svix-id` differs.

**Risks:**
- The dispatcher must start once after the upgrade. Until then Svix holds the older schemas, and a test event fails.

## Related ADRs

- ADR-0009 - extends
- ADR-0055 - related-to
