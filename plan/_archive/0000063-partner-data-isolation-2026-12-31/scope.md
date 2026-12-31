---
title: "Scope - Partner data isolation"
summary: "In, out, and deferred boundaries for partner data isolation."
status: "active"
version: "0.21.0"
---
# Scope - Partner data isolation

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Version:** 0.21.0

## In Scope

- `partnerId` on customers, orders, and their events (ADR-0053).
- Partner keys and `CORE_API_PARTNER_KEYS` (ADR-0054).
- Dispatch of an owned event to one application (ADR-0053).

## Out of Scope

- A catalogue for one partner. Products and categories stay shared.
- A move of a customer to another partner.

## Deferred

- API keys that the portal makes. Blocked until a partner needs a key with no restart.
