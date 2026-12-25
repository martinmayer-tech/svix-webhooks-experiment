---
title: "Requirement: REQ-1303 - Receiver input checks"
summary: "The receiver refuses a signing secret with a bad base64 body at start-up, and answers 400 for a signed delivery whose svix-timestamp breaks the contract pattern."
status: "active"
version: "0.12.0"
---
# Requirement: REQ-1303 - Receiver input checks

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I see a named error for a bad signing secret, and the receiver refuses an odd timestamp.

## Functional Requirements

- This requirement fixes probe findings C1 and C2.
- C1: `loadSettings` decodes the body after `whsec_` with the decoder the Svix SDK uses (ADR-0037).
- C1: an empty body, a letter outside the base64 set, or a bad padding length throws one error. Its message is "RECEIVER_SIGNING_SECRET must be whsec_ followed by a base64 key.".
- C1: a decoded key under 24 bytes throws the same error. Svix issues 24-byte keys (S-007).
- C1: the error never holds any part of the secret or the SDK message. The start stops on it, as for every other bad setting.
- C2: `POST /webhooks` checks `svix-timestamp` against `^[0-9]{1,12}$` after the signature check and before the `svix-id` pattern check.
- C2: a value outside the pattern gets 400 `VALIDATION_ERROR` with one detail, `field` `svix-timestamp` and message "must match ^[0-9]{1,12}$". The store keeps nothing.
- C2: the raw value stays out of the reply and the log, as for `svix-id` (ADR-0031).
- C2: an unsigned delivery still gets 401 first. A plain digit timestamp keeps its present reply.
- The unit test lives at `src/partner-receiver/tests/unit/test-req-1303-receiver-input-checks.test.ts`.

## Acceptance Criteria

- [ ] AC-1: A bad secret body stops the start
  - Given receiver settings that are valid apart from the signing secret
  - When `loadSettings` reads `RECEIVER_SIGNING_SECRET` as each of `whsec_`, `whsec_!!!!`, `whsec_AA`, and a key of 1, 3, or 23 bytes
  - Then each call throws the fixed message that names `RECEIVER_SIGNING_SECRET`
  - And no message holds `!` or `AA` or any SDK text
- [ ] AC-2: A signed odd timestamp gets 400
  - Given a receiver with a valid signing secret and an empty store
  - When Svix signs a delivery for second N and the header holds `+N`, `Nabc`, or `N.9`
  - Then each reply is 400 `VALIDATION_ERROR` with a detail whose `field` is `svix-timestamp`
  - And the store holds no event, and no reply or log line holds the raw value
- [ ] AC-3: The check order holds
  - Given the same receiver
  - When a delivery holds `Nabc` with a wrong signature, and another holds plain digits with a good one
  - Then the first reply is 401 and the second is 204

## Dependencies

- REQ-501 for the receiver settings, and REQ-502 for the verified receipt.
- ADR-0022 and ADR-0031 for the check order, extended by ADR-0037.

## Input Validation

- [ ] Input source: env var `RECEIVER_SIGNING_SECRET`, and the `svix-timestamp` header of `POST /webhooks`
- [ ] Allowed character pattern: `whsec_` and a base64 body for the secret, `^[0-9]{1,12}$` for the timestamp
- [ ] maximum length: 12 digits for the timestamp. The secret keeps no fixed length
- [ ] Failure behaviour: the start stops with a fixed message for the secret. The delivery gets 400 for the timestamp
- [ ] Logging policy: raw value not logged
