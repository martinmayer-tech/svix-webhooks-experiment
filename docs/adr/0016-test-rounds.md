---
title: "ADR 0016: run five test-and-fix rounds after roadmap row 8"
summary: "The goal to test everything runs as five fixed rounds after rows 5 to 8 ship. Each round explores edge cases over every component and fixes what it finds."
status: "accepted"
component: "none"
version: "0.4.0"
---
# ADR-0016 - Run five test-and-fix rounds after roadmap row 8

**Skill:** [north-star](../../.claude/skills/ravintio-north-star/SKILL.md)
**Feature:** 0000022-partner-portal
**Component:** none
**Decided by:** agent
**File:** `docs/adr/0016-test-rounds.md`
**Date:** 2026-12-12T09:30:00Z

## Context

On 2026-12-12 the human added a goal: "Test everything and explore edge cases for bugs. Loop until it's perfect." The agent asked two questions. The human chose to finish rows 5 to 8 first. The human also chose a fixed round count as the stop rule. The question offered five rounds as the example. The human named no other number.

## Decision

- Rows 5 to 8 ship as planned before any test round starts.
- After row 8, the roadmap gains five test-and-fix rows. Each row is one round over every shipped component.
- Each round runs the full P0 to P4 pipeline. P0 lists the edge cases to explore. P2 adds a failing test for each bug found, then the fix.
- Each round names the metrics it moves, per ADR-0012. The metrics are tests added, bugs found, and bugs fixed.
- A finding the round can't fix goes to the backlog with its severity.
- After round 5, the loop stops and the agent writes the final report. The ADR-0012 stop rule doesn't end the rounds early.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Three rounds | Shorter loop | Less coverage of edge cases | The human's chosen option named five as its example |
| Ten rounds | More coverage | Later rounds likely find little, and cost grows | No signal supports that many rounds |
| Stop after two clean rounds | Stops when bugs dry up | The human rejected this option | The human chose a fixed count |

## Affected Components

| Component | Impact |
|-----------|--------|
| none | Process only. `plan/north-star.md` and `plan/roadmap.md` change |

## Consequences

**Positive:**
- The loop has a known end and a known cost.
- Every component gets five passes of edge-case tests.

**Negative:**
- A round may find nothing new, yet still runs.

**Risks:**
- Late rounds may repeat earlier probes. Each round's P0 reads the earlier round's findings and probes new areas.

## Related ADRs

- ADR-0012 - extends
