---
title: "Backlog Entry: 0000029 - Rate limit core-api"
summary: "Add a per-key rate limit to the core-api /api/v1/ routes."
status: "open"
priority: "low"
theme: "security"
---
# Backlog Entry: 0000029 - Rate limit core-api

**Source feature:** 0000018-walking-skeleton
**Source phase:** P3
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-07

---

## Problem

The API standard needs a rate limit on public endpoints. `core-api` has none, so a caller can guess keys or fill memory without limit (security report S-001 and S-003).

## Suggested Action

Add a per-key and per-address rate limit to the `/api/v1/` routes, with a 429 error envelope in the contract.

## Observable condition

A burst over the limit gets 429 with code `RATE_LIMITED`.

## Why Deferred

The proof runs on one local host with no public deployment. The north star doesn't ask for one.
