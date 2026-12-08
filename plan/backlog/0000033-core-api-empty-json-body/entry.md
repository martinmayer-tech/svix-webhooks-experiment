---
title: "Backlog Entry: 0000033 - A bodiless call with a JSON content type returns 400"
summary: "Fastify rejects an empty body that claims to be JSON, so such a DELETE fails."
status: "open"
priority: "low"
theme: "quality"
---
# Backlog Entry: 0000033 - A bodiless call with a JSON content type returns 400

**Source feature:** 0000019-core-api-catalogue-and-orders
**Source phase:** P3
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-08

---

## Problem

A client that sends `content-type: application/json` on a `DELETE` with no body gets 400 `VALIDATION_ERROR`, "The request cannot be read.". Fastify's JSON parser rejects the empty body. This holds for every resource, products included.

## Suggested Action

Register a JSON content-type parser that reads an empty body as no body. Add a system test that deletes with the header set.

## Observable condition

`DELETE /api/v1/categories/{id}` with `content-type: application/json` and no body returns 204.

## Why Deferred

The behaviour predates this feature. Clients that send no content type on a bodiless call never meet it.
