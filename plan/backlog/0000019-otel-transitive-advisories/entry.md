---
title: "Backlog Entry: 0000019 - Review moderate advisories from OpenTelemetry"
summary: "npm audit reports 5 moderate advisories through the auto-instrumentations."
status: "open"
priority: "low"
theme: "platform"
---
# Backlog Entry: 0000019 - Review moderate advisories from OpenTelemetry

**Source feature:** 0000002-platform-skeleton

**Source phase:** P2

**Deferral source:** tech debt

**Date filed:** 2026-12-04

---

## Problem

`npm audit` reports 5 moderate advisories in `glob`, `minimatch`, `rimraf`, `gaxios`, and `gcp-metadata`. All come through `@opentelemetry/auto-instrumentations-node` 0.84.1. None is high or critical.

## Suggested Action

Recheck after the next OpenTelemetry release. Or narrow the auto-instrumentations to the ones the services use.

## Why Deferred

The fix sits in upstream packages. Narrowing the instrumentations is a step 7 design choice.
