---
title: "ADR 0038: bounded Svix calls with no SDK retries"
summary: "The dispatcher and the portal build their Svix clients with numRetries 0 and a 5 s requestTimeout. A hung Svix call then fails within 6 s. SQS redelivery and the partner's own retry replace the SDK retries."
status: "accepted"
component: "webhook-dispatcher"
version: "0.13.0"
---
# ADR-0038 - Bounded Svix calls with no SDK retries

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Component:** webhook-dispatcher
**Decided by:** agent
**File:** `docs/adr/0038-bounded-svix-calls-with-no-sdk-retries.md`
**Date:** 2026-12-25T09:21:28Z

## Context

The dispatcher and the portal set `requestTimeout: 5000` on their Svix clients. The dispatcher `quirks.md` says this setting avoids a 15 s stall.

Round 4 found that a Svix call that never answers still takes 15 s (finding A2). Svix SDK 2.11.2 retries twice by default, and each try has its own timeout. Backlog 0000054 records the same hang in the portal.

SDK 2.11.2 takes `numRetries` or `retryScheduleInMs` in its options. With `numRetries: 0`, `sendWithRetry` makes one try and returns or throws its result.

## Decision

- Each `Svix` client in the dispatcher and the portal takes `requestTimeout: 5000` and `numRetries: 0`.
- One SDK call makes one HTTP try of at most 5 s. A 5xx reply or a timeout fails at once.
- The dispatcher keeps a failed message in SQS. SQS delivers it again after the visibility timeout, with the same idempotency key.
- The dispatcher start-up registry keeps its own 5 tries with backoff (REQ-301).
- The portal returns 502 `UPSTREAM_ERROR` on a failed call, as today. The partner may retry.
- Neither service adds a time limit wrapper, since the SDK option gives the bound.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Keep 3 tries and set `requestTimeout` to 1666 ms | Brief faults still retry inside the call | A slow but healthy Svix reply over 1.7 s fails every try | It trades a stall for false failures |
| Wrap each call in an `AbortSignal` limit of 5 s | Holds the bound whatever the SDK does | The SDK sets its own signal, so the wrapper only stops waiting and the fetch runs on | The SDK option bounds the real request |
| Keep the SDK retries and accept 15 s | No change | The poll loop and a partner request stall for 15 s | It breaks the stated 5 s bound |
| Set `retryScheduleInMs: []` | One try as well | The intent reads less clearly than a count of zero | `numRetries: 0` states the rule |

## Affected Components

| Component | Impact |
|-----------|--------|
| webhook-dispatcher | One option on its Svix client. A failed send waits for SQS redelivery |
| partner-portal | One option on its Svix client. A failed call returns 502 at once |

## Consequences

**Positive:**
- A hung Svix call fails within 6 s in both services.
- The `quirks.md` claim about the stall becomes true.

**Negative:**
- A brief Svix fault now costs one SQS visibility timeout per message, not a 50 ms SDK retry.
- A portal write that hits a brief fault returns 502 where a retry might have passed.

**Risks:**
- A later SDK version renames or drops `numRetries`. The REQ-1402 tests count the requests a stand-in Svix sees, so they catch it.

## Related ADRs

- ADR-0013 - depends-on
- ADR-0014 - depends-on
- ADR-0015 - extends

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
