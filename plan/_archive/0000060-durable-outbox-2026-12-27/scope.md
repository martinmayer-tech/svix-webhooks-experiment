---
title: "Scope - Durable event outbox"
summary: "In, out, and deferred boundaries for the outbox file."
status: "active"
version: "0.18.0"
---
# Scope - Durable event outbox

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000060-durable-outbox
**Version:** 0.18.0

## In Scope

- `EVENT_OUTBOX_FILE`, the journal, and the read at start (ADR-0048).
- The guard against a second process on the file.
- The retry rule for a bus outage, and a stop that keeps the events.
- A crash test, and the Mac guide steps.

### Limits of the scope

- The file survives the death of the process. A power loss can lose its last lines.
- The outbox still holds at most 10,000 events and drops the oldest past that.

## Out of Scope

- A durable store for products, categories, customers, and orders. ADR-0004 keeps them in memory.
- Encryption of the file. The operator can encrypt the disk.

## Deferred

- A sync of each append. Blocked until a set-up needs events to survive a power loss. Until then, `core-api` loses its other data there too.
