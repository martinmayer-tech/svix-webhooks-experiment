---
title: "Scope - Delivery log and replay"
summary: "In, out, and deferred boundaries for the delivery log and replay."
status: "active"
version: "0.22.0"
---
# Scope - Delivery log and replay

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Version:** 0.22.0

## In Scope

- The attempts of one endpoint, retry, and replay (ADR-0055).
- A test event from the example of each event schema (ADR-0056).
- The portal page for all four.

## Out of Scope

- A replay of events that arrived. The partner can retry each one.
- The event payload in the log. The partner site shows it.

## Deferred

- An alarm for a failing endpoint. Blocked until row 26 adds alarms.
