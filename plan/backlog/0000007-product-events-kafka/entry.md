---
title: "Backlog Entry: 0000007 - Product change events on Kafka through an outbox"
summary: "Product change events on Kafka through an outbox"
status: "open"
priority: "medium"
theme: "initiative"
---
# Backlog Entry: 0000007 - Product change events on Kafka through an outbox

**Source feature:** 0000006-product-events-kafka
**Source phase:** I-B Activate
**Deferral source:** human request
**Date filed:** 2026-12-04

---

## Problem

Product changes stay inside the API. Async consumers have no way to learn that a product changed.

## Suggested Action

Publish a `product.created`, `product.updated`, or `product.deleted` event to a Kafka topic for each change. Write the event to an outbox table in the same transaction as the change, and relay the outbox to Kafka. Document the event schema as an AsyncAPI or JSON Schema contract.

## Observable condition

After `POST /products`, a test consumer reads one `product.created` event with the product id from the topic within 5 seconds.

## Why Deferred

The human charted this work as one step of initiative 0000001. It runs in step order.
