---
title: "ADR 0034: core-api reads page numbers as decimal digits and drops an oversized event at once"
summary: "core-api checks the raw limit and offset text before the schema check, so only decimal digits pass. The outbox drops an event whose entry passes 262,144 bytes when it arrives, with one error line."
status: "proposed"
component: "core-api"
version: "0.11.0"
---
# ADR-0034 - core-api reads page numbers as decimal digits and drops an oversized event at once

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0034-core-api-decimal-page-numbers-and-oversized-drop.md`
**Date:** 2026-12-24T11:59:41Z

## Context

Ajv coerces query text with `Number`, so `Infinity`, `1e1`, and `0x10` pass as numbers. A non-finite value also passes the `maximum` keyword after coercion, and the reply prints it as `null` (finding C1).

The outbox sends an entry over 262,144 bytes in its own call. AWS refuses the call, and the outbox tries it 5 times before it drops it (backlog item S-004).

## Decision

- A `preValidation` hook on the list routes checks the raw `limit` and `offset` text. Text must match `^[0-9]+$` and read as a safe whole number. Any other text gets 400 `VALIDATION_ERROR` that names the field.
- The schema check then applies the contract bounds as before. The contract text stays as it is.
- `enqueue` measures each new event with `entrySize`. An entry over `MAX_REQUEST_BYTES` never joins the queue. The outbox logs one error line with the event id, type, and size, and ends its span with an error.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Add `pattern` to the query schema | The rule lives in the contract | Ajv coerces before `pattern` runs, and `pattern` skips numbers | It would not stop the coerced forms, and the brief keeps the contract as it is |
| Turn off coercion and parse each query field by hand | Full control | Every route repeats the parse, and filters such as `categoryId` need coercion too | Two fields need the rule, not every field |
| Drop the oversized entry when a batch forms | One place for the size rule | The event sits in the queue and counts against capacity until the drain reaches it | A drop on arrival frees the slot at once |
| Refuse the HTTP write that raises the event | The client learns of the fault | The record already exists, and the contract lists no such status | Events follow the write, as REQ-002 sets |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | One hook on the list routes and one size test in `enqueue` |

## Consequences

**Positive:**
- No list reply holds `null` in its `pagination`.
- An oversized event costs one log line and no AWS call.

**Negative:**
- A client that sends `limit=1e1` today now gets 400.
- An oversized event never reaches a partner. Only the log line records it.

**Risks:**
- An event near the limit after a data change drops where it once sent. The log line names its id and size, so an operator can trace it.

## Related ADRs

- ADR-0030 - extends
- ADR-0002 - depends-on
