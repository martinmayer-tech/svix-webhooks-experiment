---
title: "Requirement: REQ-1203 - Portal input limits"
summary: "The portal counts code points for its length limits and refuses a private endpoint host unless PORTAL_ALLOW_HTTP is on."
status: "active"
version: "0.11.0"
---
# Requirement: REQ-1203 - Portal input limits

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Source:** US-003
**Priority:** must-have

## User Story

As a partner, I can use emoji up to each stated length, and the portal refuses a private host.

## Functional Requirements

- This requirement fixes probe finding C2 and backlog item S-002 of entry 0000052.
- The partner name check in `src/partner-portal/src/app.ts` counts code points. A name holds 1 to 100 code points.
- The endpoint description check in `src/partner-portal/src/auth-options.ts` counts code points. A description holds at most 200 code points.
- A count of code points equals JSON Schema `maxLength`, so the checks match the contract. The URL limit of 2048 stays as it is.
- With `PORTAL_ALLOW_HTTP` off, `checkUrl` refuses a URL whose parsed host is a private host, as ADR-0033 lists:
  - IPv4 `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.0.0.0/24`, `192.0.2.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`, `203.0.113.0/24`, `224.0.0.0/4`, and `240.0.0.0/4`
  - IPv6 `::/96`, which holds `::`, `::1`, and the old IPv4-compatible forms
  - IPv6 `100::/64`, `fc00::/7`, `fe80::/10`, `fec0::/10`, `ff00::/8`, and an IPv4-mapped address in a refused IPv4 range
  - the IPv6 translation prefixes `::ffff:0:0:0/96`, `64:ff9b::/96`, `64:ff9b:1::/48`, `2002::/16`, and `2001::/32`, whole
  - the name `localhost` and any name that ends in `.localhost`, in any case and with any number of final dots
- The check reads the host after the URL parser runs. The parser turns `0x7f000001`, `2130706433`, `0177.0.0.1`, and `127.1` into `127.0.0.1`, so every IPv4 form meets the same test.
- A refusal gets 400 `VALIDATION_ERROR` with a detail whose `field` is `url` and the message "must not name a loopback, private, or link-local host". The Svix fake gets no call.
- With `PORTAL_ALLOW_HTTP` on, the private host check does not run. Local runs keep their `http://127.0.0.1` endpoints.
- The `url` description in `src/partner-portal/openapi.yaml` names the private host rule. The schema itself stays as it is.
- The unit test lives at `src/partner-portal/tests/unit/test-req-1203-portal-input-limits.test.ts`.

## Acceptance Criteria

- [ ] AC-1: Length limits count code points
  - Given a portal with an operator token, a partner token, and a Svix API fake
  - When the operator creates a partner named with 100 emoji, then one named with 101 emoji
  - And the partner registers an endpoint with a description of 200 emoji, then one of 201 emoji
  - Then the first of each pair gets 201, and the second gets 400 with a detail for `name` or `description`
- [ ] AC-2: Private hosts get 400
  - Given a portal with `PORTAL_ALLOW_HTTP` off and a Svix API fake
  - When the partner sends `POST /v1/endpoints` with each of `https://0x7f000001/`, `https://2130706433/`, `https://10.1.2.3/`, `https://169.254.169.254/`, `https://[::1]/`, `https://[::ffff:127.0.0.1]/`, `https://[fd00:ec2::254]/`, and `https://LOCALHOST./`
  - Then each reply is 400 with code `VALIDATION_ERROR` and a detail whose `field` is `url`
  - And the Svix fake records no endpoint create
- [ ] AC-3: Public hosts pass, and the switch opens loopback
  - Given a portal with `PORTAL_ALLOW_HTTP` off, then a second portal with it on
  - When the partner registers `https://93.184.215.14/in` and `https://172.32.0.1/in` on the first, and `http://127.0.0.1:3810/webhooks` on the second
  - Then each reply is 201 with the URL in normalised form

## Dependencies

- REQ-402 for partner onboarding and REQ-404 for endpoint registration.
- REQ-1103 for the URL text checks that run before the parser.
- ADR-0019 for loopback `http` in CI, and ADR-0033 for the private host ranges.

## Input Validation

- [ ] Input source: the `name` field of `POST /v1/partners`, and the `url` and `description` fields of `POST /v1/endpoints`
- [ ] Allowed character pattern: any text for `name` and `description`, and a URL whose host is not private when `PORTAL_ALLOW_HTTP` is off
- [ ] maximum length: 100 code points for `name`, 200 for `description`, and 2048 characters for `url`
- [ ] Failure behaviour: 400 `VALIDATION_ERROR` with a detail for the field, and no Svix call
- [ ] Logging policy: raw value not logged
