---
title: "Backlog Entry: 0000009 - Webhook subscriptions and dispatch through Svix"
summary: "Webhook subscriptions and dispatch through Svix"
status: "open"
priority: "medium"
theme: "initiative"
---
# Backlog Entry: 0000009 - Webhook subscriptions and dispatch through Svix

**Source feature:** 0000008-svix-webhook-dispatch
**Source phase:** I-B Activate
**Deferral source:** human request
**Date filed:** 2026-12-04

---

## Problem

External systems cannot subscribe to product changes over HTTP.

## Suggested Action

Add webhook subscription endpoints to the OpenAPI contract that create, list, and delete Svix endpoints for a subscriber. Add a `webhook-dispatcher` component that sends each Kafka event to Svix as a message. The event id is the idempotency key.

## Observable condition

After a subscriber registers a URL and a product changes, the Svix server reports one successful delivery to that URL.

## Why Deferred

The human charted this work as one step of initiative 0000001. It runs in step order.
