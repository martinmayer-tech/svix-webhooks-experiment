---
title: "ADR 0052: split the hosted partner goal into seven rows"
summary: "The goal to serve one real partner on a hosted service becomes seven roadmap rows. Partner data isolation comes first."
status: "accepted"
component: "none"
version: "0.20.0"
---
# ADR-0052 - Split the hosted partner goal into seven rows

**Skill:** [north-star](../../.claude/skills/ravintio-north-star/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Component:** none
**Decided by:** agent
**File:** `docs/adr/0052-hosted-partner-roadmap.md`
**Date:** 2026-12-31T06:37:54Z

## Context

On 2026-12-30 the human asked for an ambitious next goal. The agent proposed one partner on a hosted AWS service, and the human approved it on 2026-12-31.

The dispatcher sends every event to every partner (ADR-0014). A second partner would see the customers and orders of the first. The final report of 2026-12-27 did not name this gap.

## Decision

- Seven rows follow row 21, in the order that the human approved.
- Partner data isolation comes first, because each later row shows partner data in more places.
- The delivery log and endpoint control follow. Neither needs AWS.
- The hosted rows (25, 26, and 28) build and test their code without an AWS account. Their proof on AWS waits for an account from the human.
- The limit on databases stands. `core-api` keeps its records in memory, so the hosted trial uses made-up data.
- The loop ends after row 28.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Host first | An early proof on AWS | The first two partners would share data | A hosted leak costs more than a local one |
| Close the backlog first | A shorter list | No entry moves the goal much | Row 26 takes in the one open medium finding |
| Test rounds first | More bugs found | The largest gap is a design gap | A test round tests what the design says |

## Affected Components

| Component | Impact |
|-----------|--------|
| none | Process only. `plan/north-star.md` and `plan/roadmap.md` change |

## Consequences

**Positive:**
- Each part of the goal has a row.

**Negative:**
- Real orders stay out of the trial until the human lifts the database limit.

**Risks:**
- The Mac checks have not run. A fault on real AWS could change row 25.

## Related ADRs

- ADR-0014 - related-to
- ADR-0044 - extends
