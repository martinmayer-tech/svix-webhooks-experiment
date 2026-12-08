---
title: "Backlog Entry: 0000031 - core-api treats an uppercase UUID as a missing id"
summary: "Lookups compare ids by case, so an uppercase UUID returns 404 or 422."
status: "open"
priority: "low"
theme: "quality"
---
# Backlog Entry: 0000031 - core-api treats an uppercase UUID as a missing id

**Source feature:** 0000019-core-api-catalogue-and-orders
**Source phase:** P2
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-08

---

## Problem

The contract's `format: uuid` accepts an uppercase UUID. The stores compare ids by case. So `GET /api/v1/orders/{ID}` with an uppercase id returns 404, and an order with an uppercase `productId` returns 422 `REFERENCE_NOT_FOUND`.

## Suggested Action

Lowercase every id at the route boundary, or restrict the contract to lowercase UUIDs with a `pattern`.

## Observable condition

A request with the uppercase form of a stored id finds the record.

## Why Deferred

The issue misses partners that send the ids `core-api` returns. The fix touches every route.
