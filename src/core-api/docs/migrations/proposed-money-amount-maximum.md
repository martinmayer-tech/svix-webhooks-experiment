---
title: "Migration proposal: Money amount maximum"
summary: "Cap Money.amount at 9007199254740991, the largest whole number a JSON reader keeps exact."
status: "proposed"
version: "0.10.0"
---
# Migration proposal: Money amount maximum

**Component:** core-api
**Migration:** M-004
**Destructive:** no

## Change

- `Money.amount` gains `maximum: 9007199254740991` in `src/core-api/openapi.yaml`. Product `price`, order line `unitPrice` and `lineTotal`, and order `total` all use `Money`.
- The `offset` query parameter gains the same `maximum`. No store holds it.
- No field appears, disappears, or changes type or name.

## Why it is not destructive

- No stored value can exceed the cap. Node holds each amount as a number, which loses exactness above 9007199254740991.
- The order total guard already refuses a total above the cap.
- A restart clears every map (ADR-0004), so no stored data needs a move.
- The change drops no column or table and renames nothing, so it needs no human approval.

## Decision record

ADR-0030 records the agent's decision to apply this change. REQ-1101 holds the test.
