---
title: "Backlog Entry: 0000018 - Add Node types as a direct dependency"
summary: "Type check rests on a transitive @types/node."
status: "open"
priority: "low"
theme: "platform"
---
# Backlog Entry: 0000018 - Add Node types as a direct dependency

**Source feature:** 0000002-platform-skeleton

**Source phase:** P2

**Deferral source:** tech debt

**Date filed:** 2026-12-04

---

## Problem

The workspace type check needs `@types/node`. The initiative chart does not list it, so the workspace gets it through `@types/pg` and `@types/connect`. Those come with `@opentelemetry/auto-instrumentations-node`. An upgrade that drops that chain breaks `npm run typecheck`. See `src/platform-telemetry/docs/quirks.md`.

## Suggested Action

Approve `@types/node` for Node 22 and add it to the root `devDependencies`.

## Why Deferred

Adding it needs a dependency approval that the chart does not hold.
