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

**Unpredicted additive changes:** pre-approved

| Step | Component | Change | Kind |
|------|-----------|--------|------|
| 1 | none | none | none |
| 2 | resource-api | New table `products`: `id` uuid primary key, `name` text, `description` text, `price_minor` integer, `currency` char(3), `created_at` timestamptz, `updated_at` timestamptz | additive |
| 3 | resource-api | New table `outbox`: `id` uuid primary key, `event_type` text, `aggregate_id` uuid, `payload` jsonb, `headers` jsonb, `created_at` timestamptz, `published_at` timestamptz null, plus an index on unpublished rows | additive |
| 4 | none | none. Svix owns subscription data. The subscriber id maps to the Svix application uid | none |
| 5 | none | none | none |
| 6 | consumer-app | New table `received_events` in its own database: `message_id` text primary key, `event_type` text, `payload` jsonb, `received_at` timestamptz | additive |
| 7 | none | none | none |
| 8 | none | none | none |

## Dependencies

| Step | Name | Kind | Purpose |
|------|------|------|---------|
| 1 | `typescript`, `tsx`, `eslint`, `typescript-eslint`, `vitest` | library | Build, lint, and unit test the workspace |
| 1 | `pino` | library | Structured JSON logging in the shared bootstrap package |
| 1 | `@opentelemetry/api`, `@opentelemetry/sdk-node`, `@opentelemetry/auto-instrumentations-node`, `@opentelemetry/exporter-trace-otlp-http` | library | Tracing bootstrap in the shared package |
| 1 | `postgres:16`, `apache/kafka` (KRaft), `svix/svix-server`, `redis:7`, `jaegertracing/all-in-one` | service | Local Docker Compose stack and CI services |
| 2 | `fastify`, `fastify-openapi-glue`, `pg`, `node-pg-migrate` | library | Contract-first REST API and PostgreSQL migrations |
| 3 | `kafkajs` | library | Kafka producer for the outbox relay |
| 4 | `svix` | library | Svix SDK for applications, endpoints, and messages |
| 4 | `kafkajs` | library | Kafka consumer in `webhook-dispatcher` |
| 5 | `openapi-typescript`, `openapi-fetch` | library | Typed REST client generated from the OpenAPI contract |
| 6 | `svix` | library | Webhook signature verification in `consumer-app` |
| 7 | `@opentelemetry/instrumentation-pino` | library | Trace and span ids in every log line |
| 8 | none | none | none |

## Decisions

| Step | Fork | Pre-approved answer | Bump effect |
|------|------|---------------------|-------------|
| 1-8 | Run mode and run speed questions | Write `autonomous` to `plan/.run-mode` and `standard` to `plan/.run-speed` without asking | none |
| 1-8 | Branch and PR | Cut `feat/{feature-id}` from the previous step's branch (step 1 from `claude/ecstatic-hypatia-h904n8`). Push it and raise a PR to `main` through `gh api`. The human merges | none |
| 1-8 | A skill asks the human to confirm a command that no row names | Human stop: the step waits for the human | none |
| 1 | The Svix server needs a JWT signing secret | Generate a random development value into a git-ignored `.env` from `.env.example` at stack start. Never commit a real value | none |
| 1 | Kafka needs ZooKeeper or KRaft | Use `apache/kafka` in single-node KRaft mode | none |
| 1 | A service image lacks a health check | Add a Compose health check per service so `docker compose up --wait` works | none |
| 2 | `fastify-openapi-glue` rejects an OpenAPI 3.1 feature | Keep 3.1 and use only features the library supports. If that fails, drop the contract to 3.0.3 and record an ADR | none |
| 2 | Error response format | Use RFC 9457 problem details (`application/problem+json`) | none |
| 3 | Outbox relay design | A polling relay inside `resource-api`, at-least-once delivery, keyed by product id for per-product order | none |
| 4 | Svix server refuses delivery to a private IP on the Compose network | Set `SVIX_WHITELIST_SUBNETS` to the Compose subnet in the development stack only | none |
| 4 | Subscriber identity | The subscriber id from the API maps to the Svix application uid. No local table | none |
| 6 | Receiver URL that Svix can reach | Use the Compose service DNS name of `consumer-app` | none |
| 7 | No auto-instrumentation exists for `kafkajs` or the Svix hop | Inject and extract W3C trace context by hand with `@opentelemetry/api` propagation, in Kafka headers and the webhook payload | none |
| 8 | Timing flakes in async assertions | Poll with a deadline of 30 seconds and never use a fixed sleep | none |
| 8 | The CI runner lacks a Compose service | Run the stack with `docker compose` on `ubuntu-latest`, which ships Docker | none |

## Baselines

| Step | Target | Baseline | Source |
|------|--------|----------|--------|
| 1-8 | none | No speed or size target. The time bounds in `## Criteria` are test deadlines, not performance goals | Greenfield repo, no code to profile at Chart |

## Criteria

| Step | Criterion | Noise and margin | Checked in |
|------|-----------|------------------|------------|
| 1 | Every Compose service reports healthy within 120 seconds | Image pulls vary a lot. The bound applies after the images are present | local and CI |
| 3 | A test consumer reads the `product.created` event within 10 seconds of the `POST` | A Kafka consumer group join takes about 3 seconds. The brief said 5 seconds, which the critic raised to 10 to cover the join | local and CI |
| 4 | Svix reports one successful delivery within 15 seconds of the change | The Svix worker polls its queue. 15 seconds covers the poll and one retry | local and CI |
| 7 | Jaeger shows one trace with spans from three services within 15 seconds | Jaeger ingests in batches. The test polls with a deadline | local and CI |
| 8 | `npm run test:system` exits 0 | The run grows with each new test, so the criterion counts pass or fail, not total time | local and CI |

## P1 skips

| Step | Skip P1 | Reason |
|------|---------|--------|
| 1 | no | Adds code, configuration, and CI |
| 2 | no | Adds code and a schema |
| 3 | no | Adds code and a schema |
| 4 | no | Adds a component and an API change |
| 5 | no | Adds a component |
| 6 | no | Adds code and a schema |
| 7 | no | Changes code in every component |
| 8 | no | Adds a test suite and a CI job |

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
