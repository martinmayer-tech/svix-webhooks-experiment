---
title: "Requirement: REQ-1402 - Bounded Svix calls"
summary: "The dispatcher and the portal make one Svix try per SDK call with a 5 s limit, so a hung Svix fails within 6 s."
status: "active"
version: "0.13.0"
---
# Requirement: REQ-1402 - Bounded Svix calls

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Source:** US-002
**Priority:** must-have

## User Story

As an operator, I see a hung Svix call fail within about 5 s, so that no call stalls for 15 s.

## Functional Requirements

- This requirement fixes probe finding A2 in the dispatcher and the portal Svix hang from backlog 0000054.
- Svix SDK 2.11.2, as `package-lock.json` pins it, retries twice by default. Each try has its own `requestTimeout`.
- The SDK takes `numRetries: 0`, which sends one try only. The services need no time limit wrapper of their own (ADR-0038).
- The dispatcher `createSvixApis` builds its `Svix` client with `requestTimeout: 5000` and `numRetries: 0`.
- The portal `createPortalSvix` builds its `Svix` client with the same two options.
- A Svix 5xx reply or a timeout now fails at once, with no SDK retry.
- In the dispatcher, a failed send keeps the message, so SQS delivers it again after the visibility timeout. The idempotency key stays the event id.
- The dispatcher start-up registry keeps its own 5 tries (REQ-301). Each try now takes at most 5 s.
- In the portal, a failed Svix call still returns 502 `UPSTREAM_ERROR`, as today.
- A list that reads several Svix pages makes one bounded call per page.
- The dispatcher test lives at `src/webhook-dispatcher/tests/unit/test-req-1402-bounded-svix-calls.test.ts`.
- The portal test lives at `src/partner-portal/tests/unit/test-req-1402-bounded-svix-calls.test.ts`.

## Acceptance Criteria

- [ ] AC-1: A hung Svix fails a dispatcher call within 6 s
  - Given a TCP listener on an ephemeral loopback port that accepts each socket and never answers
  - When the test calls `createSvixApis(url, token).messages.createMessage` against it
  - Then the call rejects within 6000 ms
  - And the listener saw exactly one connection with one request
- [ ] AC-2: A hung Svix gives a portal 502 within 6 s
  - Given a portal app built on `createPortalSvix` against the same kind of listener, and a valid operator token
  - When the operator sends `POST /v1/partners` with a valid body
  - Then the reply is 502 `UPSTREAM_ERROR` within 6000 ms
  - And the listener saw exactly one request
- [ ] AC-3: A Svix 500 gets no SDK retry
  - Given a stand-in Svix that answers every request with 500
  - When the dispatcher creates one message and the portal calls `getApplication` once
  - Then each stand-in saw exactly one request for the call

## Dependencies

- REQ-302 and REQ-303 for the poll loop and the sender, and REQ-402 for onboarding.
- ADR-0038 for the single try and the 5 s limit.
