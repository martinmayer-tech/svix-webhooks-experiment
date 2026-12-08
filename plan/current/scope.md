---
title: "Scope - API events on Amazon EventBridge"
summary: "In, out, and deferred boundaries for the EventBridge events slice."
status: "active"
version: "0.3.0"
---
# Scope - API events on Amazon EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Version:** 0.3.0

## In Scope

- A new `src/api-events` package with 11 JSON Schemas, TypeScript types, `EVENT_TYPES`, and `validateEvent`.
- One event per successful `core-api` write, and none for a refused write.
- An in-memory outbox and a drainer that calls `PutEvents` in batches of at most 10, with retry and backoff.
- The `EVENTS_PUBLISHER`, `EVENT_BUS_NAME`, `AWS_REGION`, and `EVENTBRIDGE_ENDPOINT` settings.
- A test-only fake EventBridge endpoint and Playwright system tests against it.
- A Mac run guide section for a real bus.
- Updates to the `core-api` manifest, a new `api-events` manifest, their docs, and the living docs.

## Out of Scope

- Svix and the dispatcher. Roadmap row 4.
- Tracing. Roadmap row 7.
- EventBridge rules, targets, and archives in code. The Mac guide creates a rule by hand for the check.
- The EventBridge schema registry. The story map names it as a gap.
- A durable outbox that survives a restart. The story map names it as a gap.
- Infrastructure as code for the bus.
- Any database.

## Deferred

- Nothing deferred.
