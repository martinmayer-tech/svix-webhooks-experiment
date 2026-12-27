---
title: "ADR 0049: 32 Svix calls in flight, and a measured partner count"
summary: "A setting caps the Svix calls in flight, and a load spec proves the dispatch delay at 100 partners."
status: "accepted"
component: "webhook-dispatcher"
version: "0.19.0"
---
# ADR-0049 - 32 Svix calls in flight, and a measured partner count

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000061-dispatch-at-scale
**Component:** webhook-dispatcher
**Decided by:** agent
**File:** `docs/adr/0049-dispatch-at-scale.md`
**Date:** 2026-12-27T22:56:46Z

## Context

The dispatcher makes one Svix call per event and partner (ADR-0014), with 8 calls in flight. Backlog 0000039 asks for a target by partner count.

A probe on a machine of 4 cores found two limits. A Svix server on the same machine takes about 2,000 calls a second, whatever the number in flight. With 20 ms of network delay, 8 calls in flight took 7.5 s for a burst that 32 calls sent in 2.6 s.

## Decision

- `SVIX_MAX_IN_FLIGHT` caps the calls in flight, from 1 to 256. The default moves from 8 to 32.
- The target is a dispatch delay p95 under 2 s at 100 partners and 5 events a second. A system spec proves it on each CI run.
- The dispatcher docs hold a table of measured counts and rates.
- Each system suite deletes the Svix applications that it made.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Cache the application list | One call less per batch | A partner who joins misses events until the cache expires | 200 applications list in 11 ms |
| 64 calls in flight | A faster burst to a distant server | No gain on one machine, and more load on a small Svix | An operator can set it |
| Several batches at once | One slow call delays no later batch | More code, and more events out of order | One process meets the target |
| Send only to partners with an endpoint | Fewer messages | One more list call per partner, and no message history | It breaks ADR-0014 |

## Affected Components

| Component | Impact |
|-----------|--------|
| webhook-dispatcher | The setting, the load spec, and the clean-up helper |
| The other suites that use Svix | The clean-up after each run |

## Consequences

**Positive:**
- An operator can plan growth from measured numbers.

**Negative:**
- Each CI run takes about 10 s longer.

**Risks:**
- A small Svix server can slow down under 32 calls. The setting goes lower.

## Related ADRs

- ADR-0014 - extends
- ADR-0038 - related-to

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
