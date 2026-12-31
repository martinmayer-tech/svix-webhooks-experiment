---
title: "Migration proposal: record owner"
summary: "Give each customer and order the id of the partner that owns it."
status: "applied"
version: "0.21.0"
---
# Migration proposal: record owner

**Component:** core-api
**Migration:** M-006
**Destructive:** no

## Change

- Add `partnerId` to customers and orders. It is a required string of the form `^app_[A-Za-z0-9]{1,64}$`.
- Add `partnerId` to the outbox events of the five customer and order types.
- Make `email` unique within one partner. It was unique across all customers.

## Why it is additive

- No field disappears, and no field changes type or name.
- The stores are in memory, so a restart leaves no older record without a partner.
- The email rule only widens. Each email that was valid stays valid.

## Before the upgrade

The outbox file and the queue can hold older customer and order events with no `partnerId`. The dispatcher refuses each one and logs its id. Before the upgrade, stop the writes and wait until both are empty.

## Decision record

ADR-0053 records the agent's decision to apply this change.
