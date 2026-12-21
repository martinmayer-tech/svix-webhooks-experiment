---
title: "Requirement: REQ-1104 - Receiver and BFF ids"
summary: "The receiver applies the EventId pattern on receipt and on read. The BFF checks the cursor with the receiver's rule and answers 400 for a bad one."
status: "active"
version: "0.10.0"
---
# Requirement: REQ-1104 - Receiver and BFF ids

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Source:** US-004
**Priority:** must-have

## User Story

As a partner developer, I can open every listed event, and a bad cursor gets 400, so that the site shows no dead link.

## Functional Requirements

- This requirement fixes probe findings B4 and B2.
- B4: `POST /webhooks` in `partner-receiver` checks `svix-id` against `^[A-Za-z0-9_-]{1,128}$`. The check runs after the signature check and before the repeat check. ADR-0031 records the order.
- B4: a `svix-id` outside the pattern gets 400 `VALIDATION_ERROR` with a detail whose `field` is `svix-id`. The store keeps nothing, and the repeat set records nothing.
- B4: an unsigned or wrongly signed delivery still gets the fixed 401, whatever its `svix-id`. A missing `svix-id` still gets 401, as REQ-502 sets.
- B4: `GET /v1/events/{id}` answers 404 `NOT_FOUND` for an id outside the pattern. The receiver contract lists 404 for this route, not 400.
- B2: `partner-bff` checks `cursor` with the receiver's decode rule. A cursor is base64url text of at most 200 characters. It decodes to JSON `{ "s": n }`, where `n` is a safe whole number of 1 or more.
- B2: a cursor that breaks the rule gets 400 `VALIDATION_ERROR` with a detail whose `field` is `cursor`. The BFF makes no receiver call. ADR-0031 records why the BFF copies the rule.
- B2: a receiver 400 on a list call maps to BFF 400 `VALIDATION_ERROR`, not 502. Every other non-200 list reply stays 502 `UPSTREAM_ERROR`, as REQ-505 sets.
- The receiver test lives at `src/partner-receiver/tests/unit/test-req-1104-receiver-bff-ids.test.ts`.
- The BFF test lives at `src/partner-bff/tests/unit/test-req-1104-receiver-bff-ids.test.ts`.

## Acceptance Criteria

- [ ] AC-1: The receiver refuses an odd `svix-id`
  - Given a receiver with auth type `none` and a validly signed delivery with `svix-id` `msg.dot`
  - When the receiver gets `POST /webhooks`
  - Then the reply is 400 with code `VALIDATION_ERROR` and a detail whose `field` is `svix-id`, and `GET /v1/events` lists no event
  - And the same delivery signed with `svix-id` `msg_dot` gets 204, while an unsigned `msg.dot` delivery gets 401
- [ ] AC-2: The receiver answers 404 for an odd id on read
  - Given a receiver with one stored event
  - When a client with the read token sends `GET /v1/events/msg.dot`, and `GET /v1/events/` with an id of 129 letters
  - Then each reply is 404 with code `NOT_FOUND`
- [ ] AC-3: The BFF checks the cursor
  - Given a BFF on a receiver fake that records each call
  - When a site sends `GET /v1/webhooks?cursor=abc`, and a cursor that decodes to `{ "s": 0 }`
  - Then each reply is 400 with code `VALIDATION_ERROR` and a detail whose `field` is `cursor`, and the fake gets no call
  - And a receiver 400 reply to the valid cursor `eyJzIjoxfQ` gives BFF 400 `VALIDATION_ERROR`, not 502

## Dependencies

- REQ-502 and REQ-503 for the receipt checks. REQ-504 for the read API and the cursor. REQ-505 for the BFF list.
- ADR-0022 for the receiver check order, which ADR-0031 extends. ADR-0021 for the receiver store.
- Assumption A-002 in the risk register for real Svix ids.

## Input Validation

- [ ] Input source: the `svix-id` header of `POST /webhooks`, the `{id}` path of `GET /v1/events/{id}`, and the `cursor` query of `GET /v1/webhooks`
- [ ] Allowed character pattern: `[A-Za-z0-9_-]` for `svix-id`, the path id, and the cursor text
- [ ] maximum length: 128 characters for an id, 200 for a cursor
- [ ] Failure behaviour: 400 `VALIDATION_ERROR` on receipt and on the BFF list, 404 `NOT_FOUND` on the receiver read
- [ ] Logging policy: raw value not logged for a refused id or cursor
