---
title: "Scope - Dispatch delay by partner count"
summary: "In, out, and deferred boundaries for the dispatch delay."
status: "active"
version: "0.19.0"
---
# Scope - Dispatch delay by partner count

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000061-dispatch-at-scale
**Version:** 0.19.0

## In Scope

- `SVIX_MAX_IN_FLIGHT` with a default of 32 (ADR-0049).
- A system spec that measures the delay by partner count.
- A clean-up of Svix applications after each system suite.

## Out of Scope

- A cached application list. 200 applications list in 11 ms.
- A change to the Svix server, its queue, or its database.
- A burst above the rate that one Svix server can take. The docs state the rate.

## Deferred

- More than one batch at a time. Blocked until one dispatcher process no longer keeps up. An operator can start a second process on the same queue today.
