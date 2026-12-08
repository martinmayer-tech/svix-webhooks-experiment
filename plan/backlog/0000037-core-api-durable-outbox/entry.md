---
title: "Backlog Entry: 0000037 - A durable event outbox that survives a restart"
summary: "The in-memory outbox loses queued events on a crash, so a store such as a file or database could keep them."
status: "open"
priority: "low"
theme: "quality"
---
# Backlog Entry: 0000037 - A durable event outbox that survives a restart

**Source feature:** 0000020-eventbridge-api-events
**Source phase:** P2
**Deferral source:** deliberate scope decision
**Date filed:** 2026-12-08

---

## Problem

The `core-api` outbox lives in memory (ADR-0010). A crash or a kill signal loses the events that the drainer has not yet sent. `app.close()` drains once with a 2 s limit, so only a clean stop keeps them. Risk R-001 of the feature records the loss. The story map lists it as a gap.

## Suggested Action

Write each event to a durable store in the same step as the data write, and have the drainer read from that store. Pick the store in a new ADR, because the north star allows no database besides the one Svix needs.

## Observable condition

Kill `core-api` with events in the outbox, restart it, and the events arrive at the bus.

## Why Deferred

The brief rules out a durable outbox, and `plan/current/scope.md` lists it as out of scope. The data itself lives in memory (ADR-0004), so the events would outlive the data they describe.
