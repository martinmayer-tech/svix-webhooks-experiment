---
title: "Initiative: 0000001 - Webhooks prototype"
summary: "A prototype product API with REST CRUD, Kafka events, Svix webhooks, a consuming client, tracing, logging, and system API tests."
status: "proposed"  # proposed | charted | active | delivered | blocked
---
# Initiative: 0000001 - Webhooks prototype

**Goal:** Deliver a prototype OpenAPI service with REST CRUD for products. Changes flow out as Kafka events and as Svix webhooks. A consumer app calls the REST API and registers for webhooks. Tracing, logging, and system API tests prove the full flow.

**Branch:** initiative/0000001-webhooks-prototype

**Status:** proposed

**Position:** 1

**Speed:** standard

**Step CI fixes:** allowed

**Concurrency:** 1

**Run model:** serial feature runs in a cloud session, with no driver. Each step runs P0 to P4 on its own `feat/{feature-id}` branch, cut from the previous step's branch. Each step raises a PR to `main` through the GitHub REST API. The human merges the PRs in step order.

## Stop conditions

- A step prints a `Blocked:` line.
- A step's CI fails twice after its own fixes.
- A step needs a dependency, schema change, or fork that no row below approves.

## Schema changes

**Unpredicted additive changes:** stop

| Step | Component | Change | Kind |
|------|-----------|--------|------|
| 1 | none | none | none |
| 2 | none | none | none |
| 3 | none | none | none |
| 4 | none | none | none |
| 5 | none | none | none |
| 6 | none | none | none |
| 7 | none | none | none |
| 8 | none | none | none |

## Dependencies

| Step | Name | Kind | Purpose |
|------|------|------|---------|
| 1 | none | none | none |
| 2 | none | none | none |
| 3 | none | none | none |
| 4 | none | none | none |
| 5 | none | none | none |
| 6 | none | none | none |
| 7 | none | none | none |
| 8 | none | none | none |

## Decisions

| Step | Fork | Pre-approved answer | Bump effect |
|------|------|---------------------|-------------|
| 1 | none | none | none |
| 2 | none | none | none |
| 3 | none | none | none |
| 4 | none | none | none |
| 5 | none | none | none |
| 6 | none | none | none |
| 7 | none | none | none |
| 8 | none | none | none |

## Baselines

| Step | Target | Baseline | Source |
|------|--------|----------|--------|
| 1 | none | none | none |
| 2 | none | none | none |
| 3 | none | none | none |
| 4 | none | none | none |
| 5 | none | none | none |
| 6 | none | none | none |
| 7 | none | none | none |
| 8 | none | none | none |

## Criteria

| Step | Criterion | Noise and margin | Checked in |
|------|-----------|------------------|------------|
| 1 | none | none | none |
| 2 | none | none | none |
| 3 | none | none | none |
| 4 | none | none | none |
| 5 | none | none | none |
| 6 | none | none | none |
| 7 | none | none | none |
| 8 | none | none | none |

## P1 skips

| Step | Skip P1 | Reason |
|------|---------|--------|
| 1 | no | Added after the chart. The human sets this at P1. |
| 2 | no | Added after the chart. The human sets this at P1. |
| 3 | no | Added after the chart. The human sets this at P1. |
| 4 | no | Added after the chart. The human sets this at P1. |
| 5 | no | Added after the chart. The human sets this at P1. |
| 6 | no | Added after the chart. The human sets this at P1. |
| 7 | no | Added after the chart. The human sets this at P1. |
| 8 | no | Added after the chart. The human sets this at P1. |

## Steps

| Step | Feature id | Title | Backlog entries | Bump | Version | Status | Lane | After |
|------|------------|-------|-----------------|------|---------|--------|------|-------|
| 1 | 0000002-platform-skeleton | Platform skeleton and local stack | 0000003 | minor |  | pending | platform |  |
| 2 | 0000004-products-rest-crud | Products REST CRUD from an OpenAPI contract | 0000005 | minor |  | pending | platform | 1 |
| 3 | 0000006-product-events-kafka | Product change events on Kafka through an outbox | 0000007 | minor |  | pending | platform | 2 |
| 4 | 0000008-svix-webhook-dispatch | Webhook subscriptions and dispatch through Svix | 0000009 | minor |  | pending | platform | 3 |
| 5 | 0000010-consumer-rest-client | Consumer client that calls the REST API | 0000011 | minor |  | pending | platform | 4 |
| 6 | 0000012-consumer-webhook-receiver | Consumer webhook registration and verified receiver | 0000013 | minor |  | pending | platform | 5 |
| 7 | 0000014-tracing-and-logging | End-to-end tracing and correlated logging | 0000015 | minor |  | pending | platform | 6 |
| 8 | 0000016-system-api-tests | System API tests that prove the full flow | 0000017 | minor |  | pending | platform | 7 |

## Merges

| Step | PR | Merge commit | Version | Merged at |
|------|----|--------------|---------|-----------|
