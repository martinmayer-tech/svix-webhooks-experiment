---
title: "Requirement: REQ-1103 - Portal URL check"
summary: "The portal refuses unsafe URL text and stores and sends the normalised URL."
status: "active"
version: "0.10.0"
---
# Requirement: REQ-1103 - Portal URL check

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Source:** US-003
**Priority:** must-have

## User Story

As a partner, I see the portal refuse a malformed endpoint URL, so that Svix gets only clean URLs.

## Functional Requirements

- This requirement fixes probe finding B3.
- `checkUrl` in `src/partner-portal/src/auth-options.ts` refuses URL text that holds any of these:
  - whitespace anywhere, a leading or trailing space included
  - a control character, U+0000 to U+001F or U+007F
  - a backslash
  - an `@` before the host, even with an empty user part
- `checkUrl` also refuses text that does not start with `https://`, or `http://` when `PORTAL_ALLOW_HTTP` is on. The scheme check ignores case. This catches `https:hooks.example`, which the parser accepts.
- Each refusal gets 400 `VALIDATION_ERROR` with a detail whose `field` is `url`. The Svix fake gets no call.
- The REQ-404 rules stay: at most 2048 characters, `https` only unless `PORTAL_ALLOW_HTTP` is on, and no user name or password.
- The portal stores, returns, and sends to Svix `url.href` from the parsed URL, not the raw text.
- The `url` description in `src/partner-portal/openapi.yaml` names the refused text and the normalised form. The schema itself stays as it is.
- The unit test lives at `src/partner-portal/tests/unit/test-req-1103-portal-url-check.test.ts`.

## Acceptance Criteria

- [ ] AC-1: The portal refuses the five probe URLs
  - Given a partner token and a Svix API fake
  - When the partner sends `POST /v1/endpoints` with each of ` https://hooks.example/in`, `https://hooks.example/i\tn`, `https:hooks.example/in`, `https:\\hooks.example\in`, and `https://@hooks.example/in`
  - Then each reply is 400 with code `VALIDATION_ERROR` and a detail whose `field` is `url`
  - And the Svix fake records no endpoint create
- [ ] AC-2: The portal stores a clean URL in normalised form
  - Given a partner token and a Svix API fake
  - When the partner sends `POST /v1/endpoints` with `url` `https://Hooks.Example.COM`
  - Then the reply is 201 with `url` `https://hooks.example.com/`
  - And the Svix fake records the same `https://hooks.example.com/`, and a later `GET /v1/endpoints/{endpointId}` returns it
- [ ] AC-3: Control characters and the http switch
  - Given a portal with `PORTAL_ALLOW_HTTP` on
  - When the partner sends `http://127.0.0.1:3810/webhooks`, then the same URL with a U+0007 character in its path
  - Then the first reply is 201 with the URL unchanged, and the second is 400 with a detail whose `field` is `url`

## Dependencies

- REQ-404 for endpoint registration and the existing URL rules.
- ADR-0018 for endpoint auth as Svix headers. ADR-0019 for loopback `http` in CI.

## Input Validation

- [ ] Input source: the `url` field of the `POST /v1/endpoints` body
- [ ] Allowed character pattern: printable characters other than space and backslash, with no `@` before the host, after a `https://` or `http://` start
- [ ] maximum length: 2048 characters, as REQ-404 sets
- [ ] Failure behaviour: 400 `VALIDATION_ERROR` with a detail for `url`, and no Svix call
- [ ] Logging policy: raw value not logged
