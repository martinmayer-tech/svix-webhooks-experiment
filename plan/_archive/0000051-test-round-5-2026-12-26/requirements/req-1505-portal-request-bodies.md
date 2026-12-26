---
title: "Requirement: REQ-1505 - Portal request bodies"
summary: "The portal refuses text that is not UTF-8, and accepts a call with a JSON content type and no body."
status: "active"
version: "0.14.0"
---
# Requirement: REQ-1505 - Portal request bodies

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Source:** US-005
**Priority:** must-have

## User Story

As a partner, I never see my text altered, and a request with no body works, so that the portal keeps what I sent.

## Functional Requirements

- This requirement fixes probe findings B4 and B6 in `partner-portal` (ADR-0043).
- The portal takes a JSON body as bytes and decodes it with a fatal UTF-8 decoder, as `core-api` does.
- It accepts no charset, `utf-8`, or `utf8`, in any case and with quotes. Any other charset gets 400.
- A refused body gets 400 `VALIDATION_ERROR` with `The request cannot be read.` The portal sends nothing to Svix for it.
- An empty JSON body reads as no body. A route that needs a body still answers 400 with its field details.
- The parser keeps the Fastify checks for `__proto__` and `constructor` keys.
- The contract already lists 400 for each route that takes a body, so it does not change.
- The test lives at `src/partner-portal/tests/unit/test-req-1505-portal-request-bodies.test.ts`.

## Acceptance Criteria

- [ ] AC-1: The portal refuses text that is not UTF-8
  - Given an operator token, a partner token, and a fake Svix
  - When a client sends a Latin-1 partner name, a Latin-1 endpoint description, and a body with `charset=utf-16`
  - Then each reply is 400 `VALIDATION_ERROR`, and the fake Svix sees no create
- [ ] AC-2: A call with no body works
  - Given one partner with one endpoint
  - When a client sends a token `POST` and an endpoint `DELETE`, each with a JSON content type and no body
  - Then the replies are 200 and 204
- [ ] AC-3: Valid text stays as sent
  - Given the same portal
  - When a client sends UTF-8 text with foreign letters and `charset="UTF-8"`
  - Then the reply is 201 and the fake Svix holds the exact text
  - And an empty JSON body to `POST /v1/partners` gets 400

## Dependencies

- REQ-1401 and ADR-0040 for the same rules in `core-api`.
- REQ-1203 for the portal input limits.
