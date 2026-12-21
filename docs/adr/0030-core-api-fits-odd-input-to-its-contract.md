---
title: "ADR 0030: core-api fits odd input to its contract at the boundary"
summary: "core-api lowercases ids before the stores read them and maps a framework 413 or 415 to 400 VALIDATION_ERROR. The contract gains no case pattern and no new status."
status: "accepted"
component: "core-api"
version: "0.10.0"
---
# ADR-0030 - core-api fits odd input to its contract at the boundary

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0030-core-api-fits-odd-input-to-its-contract.md`
**Date:** 2026-12-21T04:10:17Z

## Context

Round 1 found two places where `core-api` answers outside its contract.

- The contract's `format: uuid` accepts an uppercase id. The stores compare ids by case, so an uppercase id gets 404 or 422 (backlog entry 0000031).
- Fastify answers 415 for a body with no content type and 413 for a body over 1 MiB. Neither status is in `openapi.yaml`. REQ-003 sets 400 `VALIDATION_ERROR` for a request that breaks the contract (finding B6).

Each fix can change the code or change the contract. A partner client builds against the contract, so a contract change reaches every client. One ADR holds both choices, because both answer the same question. Each keeps the contract and fits the code to it.

## Decision

- A route hook lowercases each id before a store reads it. It covers the path `id`, the body id fields, and the query id filters.
- The contract keeps `format: uuid` with no case `pattern`. Replies and events carry the stored lowercase id.
- The error handler maps a framework 413 or 415 to 400 `VALIDATION_ERROR` with the message "The request cannot be read.".
- The contract gains no 413 or 415 reply. The 1 MiB body limit stays.
- The router errors go through the same map, by the Fastify `frameworkErrors` option. A broken percent code (400) and a path part over 100 characters (414) get 400 `VALIDATION_ERROR` with the same message. P3 added this after a probe found the raw Fastify body.
- The contract changes only where a value has no safe meaning. `Money.amount` and the `offset` query gain `maximum: 9007199254740991`, the largest whole number a JSON reader keeps exact. Migration proposal M-004 at `src/core-api/docs/migrations/proposed-money-amount-maximum.md` records the `Money` change.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Add a lowercase `pattern` to each id in the contract | The contract states the rule, and the stores need no change | A client that sends an uppercase id now gets 400, which breaks a valid call today | The fix would narrow the contract for a case it already allows |
| Compare ids without case in each store | No hook, and the stored id keeps the client's case | Four stores and every reference check change, and a missed compare brings the bug back | One hook at the boundary covers every route at once |
| Add 413 and 415 to the contract | The reply names the real fault | Every client and the parity tests gain two statuses for one rare fault | REQ-003 already names 400 for a body the service cannot read |
| Two ADRs, one per choice | Each record stays narrow | Both records weigh the same trade-off and name the same rule | One record keeps the shared rule in one place |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | One id hook, one error-handler branch, and two `maximum` limits in `openapi.yaml` |

## Consequences

**Positive:**
- A partner who sends any case of a stored id finds the record.
- Every `core-api` error reply stays inside the contract's status list.
- The contract stays the same for every valid call.

**Negative:**
- The reply id may differ in case from the id the client sent.
- A 400 for an oversized body tells the client less than a 413 would.

**Risks:**
- Lowercasing hides a client bug that sends mixed case. The contract allows any case, so the agent accepts this risk.

## Related ADRs

- ADR-0003 - extends
- ADR-0004 - related-to
- ADR-0008 - related-to
