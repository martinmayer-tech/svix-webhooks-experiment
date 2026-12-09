---
title: "Migration proposal: event outbox"
summary: "Add the in-memory outbox queue that holds events until the drainer sends them."
status: "applied"
version: "0.3.0"
---
# Migration proposal: event outbox

**Component:** core-api
**Migration:** M-003
**Destructive:** no

## Change

- Add one in-memory queue, the outbox. It holds an event and its try count.
- No existing map changes.

## Why it is additive

- No field disappears, and no field changes type or name.
- The outbox starts empty, and a restart clears it (ADR-0004, ADR-0010).
- The default publisher `none` discards every event, so a run with no AWS setting behaves as before.

## Decision record

ADR-0010 records the agent's decision to apply this change.
