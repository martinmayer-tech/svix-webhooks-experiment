---
title: "Backlog Entry: 0000032 - Money.amount has no maximum"
summary: "A product price above the safe integer limit passes validation."
status: "open"
priority: "low"
theme: "quality"
---
# Backlog Entry: 0000032 - Money.amount has no maximum

**Source feature:** 0000019-core-api-catalogue-and-orders
**Source phase:** P2
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-08

---

## Problem

The `Money` schema sets `minimum: 0` and no `maximum`. A product with `price.amount` of `1e21` passes, and the response serialises it as `1e+21`.

## Suggested Action

Add `maximum: 9007199254740991` to `Money.amount` in `src/core-api/openapi.yaml`.

## Observable condition

A product create with `price.amount` above `Number.MAX_SAFE_INTEGER` returns 400 `VALIDATION_ERROR`.

## Why Deferred

The gap predates this feature. The order total guard already refuses a total above the limit.
