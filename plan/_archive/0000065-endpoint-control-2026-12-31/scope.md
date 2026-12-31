---
title: "Scope - Endpoint control"
summary: "In, out, and deferred boundaries for endpoint control."
status: "active"
version: "0.23.0"
---
# Scope - Endpoint control

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Version:** 0.23.0

## In Scope

- A change of the URL, description, event types, and auth in one call (ADR-0057).
- A turn-on for a disabled endpoint (ADR-0057).
- A rotation of the signing secret with 24 hours of overlap (ADR-0058).
- The portal page for all three, and the signing secret on the page.

## Out of Scope

- A partner that turns its own endpoint off. Svix never delivers the events of that time.
- A secret that the partner chooses.

## Deferred

- Events that Svix published while an endpoint was off. Blocked until Svix offers a call that sends them.
- An alarm for a disabled endpoint. Blocked until row 26 adds alarms.
