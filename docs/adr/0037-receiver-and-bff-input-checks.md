---
title: "ADR 0037: receiver secret and timestamp checks, and the BFF URL and summary rules"
summary: "The receiver decodes its signing secret at start-up and checks the svix-timestamp pattern after the signature. The BFF refuses a receiver URL with a user part and maps a summary 400 from the receiver to 502."
status: "proposed"
component: "partner-receiver"
version: "0.12.0"
---
# ADR-0037 - Receiver secret and timestamp checks, and the BFF URL and summary rules

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Component:** partner-receiver
**Decided by:** agent
**File:** `docs/adr/0037-receiver-and-bff-input-checks.md`
**Date:** 2026-12-25T02:27:37Z

## Context

The receiver settings check reads only the `whsec_` prefix. A bad base64 body passes it, and start-up then fails with an SDK message that echoes one letter of the secret (finding C1).

The Svix SDK reads `svix-timestamp` with `parseInt`. A signed delivery with `+N`, `Nabc`, or `N.9` passes and gets 204, though the contract pattern is `^[0-9]{1,12}$` (finding C2).

The BFF settings check accepts a `RECEIVER_URL` with a user part. Every call then fails with 502 (finding C3). A receiver 400 on the summary call returns 400, though the `getSummary` contract lists 200 and 502 only (finding C4).

## Decision

- The receiver `loadSettings` decodes the secret body with the SDK decoder. Any failure throws a fixed message that names `RECEIVER_SIGNING_SECRET` only.
- A decoded key under 24 bytes throws the same message. Svix issues 24-byte keys, and the SDK accepts a one-byte key (S-007).
- `POST /webhooks` checks the timestamp pattern after the signature and before the `svix-id` pattern. A miss gets 400 `VALIDATION_ERROR` that names `svix-timestamp`.
- The check order becomes auth header, signature, timestamp pattern, `svix-id` pattern, repeat `svix-id`, and schema.
- The BFF `loadSettings` refuses a `RECEIVER_URL` whose `username` or `password` is not empty.
- The BFF maps a receiver 400 to 502 on the summary call only. The list call keeps 400, as ADR-0031 sets.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Decode the secret with `Buffer.from` | No SDK import in settings | Node skips bad letters, so `whsec_!!!!` decodes to an empty key | It would pass the secret the SDK refuses |
| Catch the SDK error at `buildApp` | One place | The start fails after the settings check, and the message needs a rewrite there | The settings check owns every named error |
| Check the timestamp before the signature | Cheaper refusal | An unsigned caller learns the rule before auth, against ADR-0022 | ADR-0031 places the `svix-id` check after the signature too |
| Strip a user part from `RECEIVER_URL` | The BFF starts | The read token and the user part could clash, and the fault hides | A named error at start is clearer |
| Add 400 to the `getSummary` contract | No code change | The summary sends a fixed query, so no client input causes the 400 | A receiver 400 there is a receiver fault |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-receiver | One settings check and one header check |
| partner-bff | One settings check and one status mapping per call |

## Consequences

**Positive:**
- A bad secret or URL stops the start with a named variable and no echo.
- Every reply matches its contract pattern and status list.

**Negative:**
- A Svix change to a fractional timestamp would get 400. Svix sends whole seconds today.

**Risks:**
- The SDK decoder changes in a later version. The settings test pins the three refused forms.

## Related ADRs

- ADR-0022 - extends
- ADR-0031 - extends
- ADR-0023 - related-to

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
