---
title: "Backlog Entry: 0000013 - Consumer webhook registration and verified receiver"
summary: "Consumer webhook registration and verified receiver"
status: "open"
priority: "medium"
theme: "initiative"
---
# Backlog Entry: 0000013 - Consumer webhook registration and verified receiver

**Source feature:** 0000012-consumer-webhook-receiver
**Source phase:** I-B Activate
**Deferral source:** human request
**Date filed:** 2026-12-04

---

## Problem

The consumer app cannot receive product changes as webhooks.

## Suggested Action

`consumer-app` registers its receiver URL through the subscription API at start-up. Its receiver endpoint verifies the Svix signature, rejects a bad signature with 401, and ignores a repeat delivery of the same message id.

## Observable condition

After a product changes, `consumer-app` records one verified event for it, and a request with a bad signature gets 401.

## Why Deferred

The human charted this work as one step of initiative 0000001. It runs in step order.
