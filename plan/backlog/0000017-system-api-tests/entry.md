---
title: "Backlog Entry: 0000017 - System API tests that prove the full flow"
summary: "System API tests that prove the full flow"
status: "open"
priority: "medium"
theme: "initiative"
---
# Backlog Entry: 0000017 - System API tests that prove the full flow

**Source feature:** 0000016-system-api-tests
**Source phase:** I-B Activate
**Deferral source:** human request
**Date filed:** 2026-12-04

---

## Problem

Unit and component tests do not prove that the whole flow works on the real stack.

## Suggested Action

Add a `system-tests` suite that starts the Compose stack and all services. It drives the REST API, then asserts the Kafka event, the webhook delivery to `consumer-app`, and the trace in Jaeger. Run it in CI.

## Observable condition

`npm run test:system` exits 0 locally and in the CI job, and covers CRUD, the Kafka event, the verified webhook, and trace continuity.

## Why Deferred

The human charted this work as one step of initiative 0000001. It runs in step order.
