---
title: "Requirement: REQ-1504 - Settings that can work"
summary: "A HOST, Svix URL, or token that a service can never use stops the start with one line that never holds the value."
status: "active"
version: "0.14.0"
---
# Requirement: REQ-1504 - Settings that can work

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Source:** US-004
**Priority:** must-have

## User Story

As an operator, I see one named error for a value that the service can never use, so that I know what to fix.

## Functional Requirements

- This requirement fixes probe findings B3, B7, and B8 (ADR-0043).
- The dispatcher, the portal, the receiver, the BFF, and the site take the `core-api` `hostSetting` check from ADR-0040.
- The message is `HOST must be an IP address or a host name.` An unset or empty `HOST` still means `127.0.0.1`.
- The same five print a listen fault as its call and code, such as `getaddrinfo ENOTFOUND`, because the system message holds `HOST`.
- The portal and the dispatcher refuse an `SVIX_SERVER_URL` with a user part, `?`, or `#`. A path or a final slash stays valid.
- The portal and the dispatcher drop outer whitespace from `SVIX_SERVER_URL` and `SVIX_AUTH_TOKEN`. The BFF does so for `RECEIVER_READ_TOKEN`. `fetch` drops it too, so such a value worked before.
- The dispatcher `SQS_ENDPOINT` check stays as it is. The probe found no fault there.
- `RECEIVER_READ_TOKEN`, `PORTAL_OPERATOR_TOKEN`, and `SVIX_AUTH_TOKEN` must match `^[!-~]+$`.
- `RECEIVER_AUTH_TOKEN` follows the same pattern. The receiver checks an auth value only when `RECEIVER_AUTH_TYPE` uses it.
- `RECEIVER_API_KEY` must match `^[!-~](?:[\t -~]*[!-~])?$`. It may hold inner spaces and tabs, but none at either end.
- `RECEIVER_BASIC_USERNAME` refuses only a colon. `RECEIVER_BASIC_PASSWORD` has no character check, since the pair travels as base64 of UTF-8.
- The token message is `{NAME} must hold visible ASCII characters only, with no space.`
- The key message ends `with no space at either end.` The user name message is `RECEIVER_BASIC_USERNAME must hold no colon.`
- The missing and minimum length checks run first and keep their messages.
- The `EVENTS_PUBLISHER` message in `core-api` becomes `EVENTS_PUBLISHER must be none or eventbridge.`
- Each start stops with exit code 1 and one line.
- Each test lives at `src/{component}/tests/unit/test-req-1504-settings-that-can-work.test.ts`.

## Acceptance Criteria

- [ ] AC-1: A bad `HOST` never shows its value
  - Given the dispatcher, the portal, the receiver, the BFF, and the site
  - When each loads `HOST=user:pw-marker@127.0.0.1`
  - Then the error is the fixed `HOST` message
  - And a start with `HOST=host-marker.invalid` exits 1 with no `host-marker` in its output
- [ ] AC-2: A Svix URL that breaks each call stops the start
  - Given the portal and the dispatcher settings
  - When `SVIX_SERVER_URL` holds a user part, a query, an empty `?`, or a fragment
  - Then loading throws one message that names `SVIX_SERVER_URL` and holds no part of the value
  - And `http://127.0.0.1:8071/` and a URL with a path still load
- [ ] AC-3: A token that no header carries stops the start
  - Given the receiver, the portal, the BFF, and the dispatcher settings
  - When a Bearer, operator, or Svix token holds an inner space, a line break, or a letter outside ASCII
  - Then loading throws one message that names the variable and holds no part of the value

## Dependencies

- REQ-1401 for the `HOST` rule in `core-api`, and REQ-1304 for the BFF URL rule.
- ADR-0037, ADR-0040, and ADR-0043.
