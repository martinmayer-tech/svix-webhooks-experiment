---
title: "Migration proposal: catalogue and orders"
summary: "Add the categories, customers, and orders maps, and an optional product categoryId."
status: "proposed"
version: "0.2.0"
---
# Migration proposal - catalogue and orders

**Component:** core-api
**Migration:** M-002
**Destructive:** no

## Change

- Add three in-memory maps: categories, customers, and orders.
- Add an optional `categoryId` to products.

## Why it is additive

- No field disappears, and no field changes type or name.
- A product without `categoryId` stays valid.
- A restart clears every map (ADR-0004), so no stored data needs a move.

## Decision record

ADR-0008 records the agent's decision to apply this change. ADR-0007 holds the order shape.
