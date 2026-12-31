---
title: "Scope - Operations"
summary: "In, out, and deferred boundaries for operations."
status: "active"
version: "0.26.0"
---
# Scope - Operations

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000067-operations
**Version:** 0.26.0

## In Scope

- An email topic, alarms, log metrics, and one dashboard in the templates (ADR-0065).
- An operations guide with one section for each alarm, and the redrive steps.
- The trace rule and the sampler (ADR-0064).
- A dead-letter queue in the fake SQS, with the count from the template.
- A child environment from an allowlist in the tracing system test.

## Out of Scope

- A deploy to AWS. The human owns the account.
- A metrics library in the services.
- An alarm for the failed deliveries of one partner. The portal shows those (ADR-0055).

## Deferred

- A place for events that the dispatcher refuses. Blocked until row 29.
