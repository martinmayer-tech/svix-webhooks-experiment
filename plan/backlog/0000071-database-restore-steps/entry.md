---
title: "Backlog Entry: 0000071 - Write and prove the database restore"
summary: "The operations guide says what to do after a restore of the Svix database, but not how to restore it."
status: "open"
priority: "medium"
theme: "operations"
---
# Backlog Entry: 0000071 - Write and prove the database restore

**Source feature:** 0000069-failure-drills
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-31

---

## Problem

`docs/operations-guide.md` tells the operator to replay the archive after a restore of the Svix database. No doc holds the restore itself. Amazon RDS restores a backup into a second database, so the hub task then needs another address. `system.yaml` has no parameter for that. The backup also lacks later partners, endpoints, and tokens.

## Suggested Action

Add a parameter for a snapshot or a restored database to `system.yaml`. Write the steps, and prove them once in an AWS account.

## Why Deferred

The roadmap row covers a stop of each part, not the loss of the database. A proof needs an AWS account.
