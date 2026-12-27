---
title: "ADR 0045: rate limits in memory, with one small limiter per service"
summary: "Four services count callers in a fixed 60 s window, in memory. An address gets 429 after 600 requests or 20 wrong credentials. The receiver limits only wrong read tokens."
status: "accepted"
component: "core-api"
version: "0.15.0"
---
# ADR-0045 - Rate limits in memory, with one small limiter per service

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0045-rate-limits.md`
**Date:** 2026-12-27T21:08:42Z

## Context

No service limits a caller. A probe sent 3,000 wrong keys to `core-api`, and it judged all of them in 306 ms. Another sent 1,000 fake partner tokens to the portal, and each one cost a Svix read. The API standard needs a rate limit on every public endpoint. Backlog 0000029, 0000040, and 0000042 record the gap.

## Decision

- `core-api`, `partner-portal`, `partner-bff`, and `partner-receiver` each hold a copy of `src/rate-limit.ts`. A unit test compares the copies.
- A caller's window lasts 60 s from its first request. Counts live in memory, and a restart clears them.
- The request limit is 600 per window. It counts per address in three services, and also per key in `core-api` and per partner in the portal.
- The failed auth limit is 20 per window per address. Past it, the service answers 429 and judges no credential, so a right guess looks like a wrong one.
- The receiver has only the failed auth limit, on its read routes. `POST /webhooks` has no limit. Svix sends for every partner from one address, so a hostile partner could point an endpoint at another receiver. Its failures would then block the real events.
- `/health` skips every limit, so a health check never fails under load.
- An IPv6 address counts by its /64 network.
- The portal counts a failure after Svix answers. Tries in flight can pass 20, and the address limit bounds them at 600.
- `RATE_LIMIT_PER_MINUTE` and `AUTH_FAILURES_PER_MINUTE` set the limits. No value turns a limit off.
- No service reads `X-Forwarded-For`, since a caller can forge it.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| `@fastify/rate-limit` 11.3.1 | Maintained, with an LRU store | It counts requests, so a limit on failures alone needs its manual API. It adds 4 packages to each service | The module needed here is about 70 lines |
| Token bucket | No double burst at a window edge | The wait time is harder to state and test | A burst of twice the limit does no harm here |
| Counts in a shared store | One limit across instances | Needs a new database | The north star allows none |
| Limit deliveries too | Bounds a flood of bad deliveries | One partner could block the events of another through the shared Svix address | Late events harm the partner more. The signing secret is too long to guess |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Address, key, and failure limits |
| partner-portal | Address, partner, and failure limits |
| partner-bff | Address limit |
| partner-receiver | Failure limit on the read routes |

## Consequences

**Positive:**
- An address gets 20 guesses a minute rather than hundreds of thousands.
- Fake portal tokens stop costing Svix reads.

**Negative:**
- Four copies of one module need to stay in step.
- Callers behind one shared address share its counts.

**Risks:**
- Behind a proxy, every caller has one address. One attacker could then lock out all partners. A deployment with a proxy needs a trusted address header first.
- With several instances, each one counts alone.
- A caller with 10,000 addresses, such as an IPv6 /48, can push out a blocked entry. It gains little, since each address already has its own 20 guesses.

## Related ADRs

- ADR-0032 - related-to
- ADR-0041 - related-to
- ADR-0043 - extends

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |

## Revision

2026-12-27: a request with no credential gets 401 and does not count as a failure. It guesses nothing, and a page on any site can send one through a user's browser (0000058 S-001). ADR-0046 holds the change.
