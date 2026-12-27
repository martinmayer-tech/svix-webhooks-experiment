---
title: "Migration proposal: outbox file"
summary: "Keep each waiting event in a local JSON Lines file beside the in-memory queue."
status: "proposed"
version: "0.18.0"
---
# Migration proposal: outbox file

**Component:** core-api
**Migration:** M-005
**Destructive:** no

## Change

- Add one file, which `EVENT_OUTBOX_FILE` names. `core-api` owns it.
- An add line holds `event` and `trace`. A done line holds `done`, a list of event ids.
- No existing map or queue field changes.

## Why it is additive

- No field disappears, and no field changes type or name.
- A start with no file makes an empty one.
- The default publisher `none` reads no file and writes none.

## Decision record

ADR-0048 records the agent's decision to apply this change.
