---
title: "Requirement: REQ-2002 - Partner count"
summary: "A spec measures the dispatch delay at a partner count, and the docs state it."
status: "active"
version: "0.19.0"
---
# Requirement: REQ-2002 - Partner count

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000061-dispatch-at-scale
**Source:** US-002
**Priority:** must-have

## User Story

As an operator, I know the partner count and event rate that keep the delay under 2 s, so that I can plan growth.

## Functional Requirements

- A system spec sends events at a steady rate to 100 partners, and logs the p95.
- `DISPATCH_LOAD_PARTNERS` and `DISPATCH_LOAD_RATE` change the load.
- The docs hold the measured table, the machine, and the way to repeat it.

## Acceptance Criteria

- [x] AC-1: Target
  - Given 100 Svix applications and 5 events a second
  - When the spec runs
  - Then the sampled applications hold every event, and the p95 delay is under 2 s
- [x] AC-2: Docs
  - Given the dispatcher docs
  - When an operator plans growth
  - Then a table gives the delay by partner count and rate, with the machine
