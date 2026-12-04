---
title: "Backlog Entry: 0000003 - Platform skeleton and local stack"
summary: "Platform skeleton and local stack"
status: "open"
priority: "medium"
theme: "initiative"
---
# Backlog Entry: 0000003 - Platform skeleton and local stack

**Source feature:** 0000002-platform-skeleton
**Source phase:** I-B Activate
**Deferral source:** human request
**Date filed:** 2026-12-04

---

## Problem

The repo has no application code, no product manifest, and no local stack. Later steps need a TypeScript workspace, a running Kafka, Svix, and PostgreSQL, and a CI job before they can build features.

## Suggested Action

Create an npm workspace for TypeScript on Node 22 with lint, type check, and Vitest. Add `product.yml`, a Docker Compose stack for PostgreSQL, Kafka in KRaft mode, the Svix server with Redis, and Jaeger. Add a shared logging and tracing bootstrap package and a GitHub Actions job that runs lint, type check, and unit tests.

## Observable condition

`docker compose up --wait` reports every service healthy, and `npm test` exits 0 locally and in CI.

## Why Deferred

The human charted this work as one step of initiative 0000001. It runs in step order.
