---
title: "ADR 0054: a partner key reaches the records of one partner"
summary: "CORE_API_PARTNER_KEYS ties each key to one partner. That key sees its own customers and orders, and reads the catalogue."
status: "accepted"
component: "core-api"
version: "0.21.0"
---
# ADR-0054 - A partner key reaches the records of one partner

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0054-partner-api-keys.md`
**Date:** 2026-12-31T06:39:31Z

## Context

Every key in `CORE_API_KEYS` reads and writes every record (ADR-0005). Separate events mean little if a partner can read the orders of another through the API.

## Decision

- `CORE_API_PARTNER_KEYS` holds `{partnerId}:{key}` entries. A partner may hold several keys.
- A key in `CORE_API_KEYS` stays an operator key. It reaches every record.
- A partner key lists, reads, creates, and changes the customers and orders of its partner only.
- `core-api` answers a foreign id as an unknown one, with 404 or 422. The reply gives no hint that the record exists.
- A partner key reads the catalogue. Each catalogue write gets 403.
- A create with a partner key takes the partner of the key. If the body names another partner, the reply is 400.
- `core-api` refuses to start if it cannot read an entry, or if two callers share a key. The message names the variable and no key.
- One partner holds at most `PARTNER_RECORD_LIMIT` customers and as many orders. The next create gets 409.
- A full outbox drops the oldest event of the owner that holds the most.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Accept the portal token in `core-api` | One credential for each partner | `core-api` would read Svix data that the portal owns | It breaks the data ownership rule |
| Send the partner in a header | No key table | Any caller can name any partner | It checks nothing |
| Answer 403 for a foreign id | A clearer error | It tells a partner that the record exists | It leaks |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | One module, one setting, the auth hook, and each route |

## Consequences

**Positive:**
- Two partners can use one `core-api` and see nothing of each other.

**Negative:**
- A new partner key needs a restart. A restart drops the in-memory records.
- No route deletes an order, so a partner at its order limit waits for the operator.

**Risks:**
- A new route could forget the limit. One test runs each customer and order route with a foreign id.

## Related ADRs

- ADR-0005 - extends
- ADR-0053 - related-to
