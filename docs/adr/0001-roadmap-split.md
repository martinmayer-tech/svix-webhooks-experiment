---
title: "ADR 0001: Roadmap split for the Svix partner webhooks proof"
summary: "The agent splits the north star into eight vertical slices, with a walking skeleton first and observability late."
status: "accepted"
component: "none"
version: "0.1.0"
---
# ADR-0001 - Roadmap split for the Svix partner webhooks proof

**Skill:** [north star](../../ravintio-north-star/skills/ravintio-north-star/SKILL.md)
**Feature:** none (roadmap)
**Component:** none
**Decided by:** agent
**File:** `docs/adr/0001-roadmap-split.md`
**Date:** 2026-12-07T22:34:22Z

## Context

The north star asks for six services, 11 event types on Amazon EventBridge, and Svix dispatch. It also asks for tracing through ADOT to CloudWatch. The repo holds no application code. The old initiative `0000001-webhooks-prototype` and its backlog entries assume Kafka and a local OpenTelemetry back end. The north star now replaces both.

The north star limits databases to "that one". The repo has no database yet. The agent reads "that one" as the Postgres database that the Svix server needs.

## Decision

Split the goal into eight features, as listed in `plan/roadmap.md`:

1. Walking skeleton with products CRUD.
2. Categories, customers, and orders.
3. API events on EventBridge.
4. Svix dispatch from EventBridge.
5. Partner portal.
6. Partner receiver, BFF, and site.
7. Tracing through ADOT to CloudWatch.
8. End-to-end proof and Mac run guide.

Each feature adds its own system API tests and Playwright tests, and adds its own rows to `docs/mac-run-guide.md`.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| One feature per north-star row (six features) | Fewer PRs | Large features, with no walking skeleton | Thin slices ship sooner and fail smaller |
| Tracing early, in the skeleton | Every later service traced from the start | ADOT and CloudWatch need AWS access that the cloud session lacks | The skeleton must stay runnable in the cloud |
| Reuse the old initiative rows | No new planning | They name Kafka and OpenObserve, which the north star now excludes | Conflicts with the north-star Limits |

## Affected Components

| Component | Impact |
|-----------|--------|
| all | Sets the build order |

## Consequences

**Positive:**
- Each feature ships one visible outcome.

**Negative:**
- Services built before feature 7 get tracing added later.

**Risks:**
- The cloud session has no AWS credentials. The agent fakes EventBridge and CloudWatch in cloud tests and lists the real checks in `docs/mac-run-guide.md`.

## Related ADRs

- None.
