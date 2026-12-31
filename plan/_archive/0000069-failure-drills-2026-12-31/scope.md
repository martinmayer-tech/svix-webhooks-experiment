---
title: "Scope - Failure drills"
summary: "In, out, and deferred boundaries for the failure drills."
status: "active"
version: "0.28.0"
---
# Scope - Failure drills

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Version:** 0.28.0

## In Scope

- Refused events stay on the queue and end in the dead-letter queue (ADR-0068).
- The dispatcher checks each 409 and sends a forgotten message again (ADR-0068).
- The bus keeps an archive, and the operations guide replays it (ADR-0069).
- A drill with 1,000 partners stops each part under load.
- The docs state the capacity and what each stop does.

## Out of Scope

- A second Valkey node or a second hub task.
- A load test on AWS.

## Deferred

- None.
