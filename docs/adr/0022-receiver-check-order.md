---
title: "ADR 0022: receiver check order, 204 for repeats, and 401 with no detail"
summary: "The receiver checks the auth header, then the signature, then the repeat id, then the schema. A repeat gets 204. A failed auth or signature check gets one fixed 401 reply."
status: "accepted"
component: "partner-receiver"
version: "0.6.0"
---
# ADR-0022 - Receiver check order, 204 for repeats, and 401 with no detail

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Component:** partner-receiver
**Decided by:** agent
**File:** `docs/adr/0022-receiver-check-order.md`
**Date:** 2026-12-13T03:32:48Z

## Context

Each delivery passes four checks: the endpoint auth header from ADR-0018, the Svix signature, the repeat `svix-id`, and the `api-events` schema. Svix retries a delivery after a non-2xx reply and stops after a 2xx reply. The order decides what a forged call can learn and what work it can cause. The reply code decides whether Svix retries.

## Decision

- The receiver runs the checks in this order: auth header, signature, repeat id, schema.
- A body over 256 KiB gets 413 before any check runs.
- The auth header check compares SHA-256 digests with `timingSafeEqual`.
- The signature check passes the raw body bytes and the three `svix-` headers to `Webhook.verify` from the `svix` SDK 2.11.2. The SDK refuses a timestamp more than 5 minutes off.
- A failed auth or signature check gets 401 with code `UNAUTHORIZED` and one fixed message. The reply never says which check failed.
- A `svix-id` already in the store gets 204 and changes nothing. The schema check does not run for a repeat.
- A schema break gets 400 with code `VALIDATION_ERROR` and the failing paths in `details`. The receiver does not record its `svix-id`.
- A new valid message gets 204.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Signature before the auth header | The signature is the stronger check | An unauthenticated caller makes the receiver run HMAC work on each call | The cheap constant-time header check turns away most forged calls first |
| Repeat check before the signature | Saves an HMAC on a retry | A forged call with a known `svix-id` learns that the id exists from a 204 | No unchecked caller may learn store state |
| 409 for a repeat | Shows the repeat in the Svix log | Svix treats non-2xx as a failure and retries until it gives up | A repeat is a success for the sender |
| 401 with a reason per check | Easier to debug | Tells a forger which part to fix | The operational model names the checks to run instead |
| 403 for a bad signature | Splits auth from integrity | Leaks which check failed through the code | A forger must not learn which check to fix |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-receiver | Fixes the check order and the reply codes for `POST /webhooks` |
| Svix server | Stops retrying a repeat, and keeps retrying a 401 or 400 until it gives up |

## Consequences

**Positive:**
- A forged call learns nothing about the store or which check failed.
- Svix retries stop as soon as the receiver holds a message.

**Negative:**
- A partner with a wrong secret sees only 401 and must compare its settings by hand.
- A repeat of a message whose first copy broke its schema gets 400 again, not 204.

**Risks:**
- A body parser changes the bytes before `Webhook.verify`, and every delivery gets 401. The webhook route keeps the raw body.

## Related ADRs

- ADR-0018 - depends-on
- ADR-0015 - depends-on
- ADR-0021 - related-to
