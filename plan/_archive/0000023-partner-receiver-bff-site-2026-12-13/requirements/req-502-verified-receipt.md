---
title: "Requirement: REQ-502 - Verified receipt"
summary: "The receiver checks the auth header and the Svix signature of each delivery, and refuses a failure with 401 and no detail."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-502 - Verified receipt

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I receive each Svix delivery with its auth header and signature checked, so that no forged call lands in my store.

## Functional Requirements

- `POST /webhooks` checks the auth header first, then the signature, then the repeat id, then the schema.
- `none` checks no header. `bearer` needs `Authorization: Bearer {RECEIVER_AUTH_TOKEN}`. `apiKey` needs `{RECEIVER_API_KEY_HEADER}: {RECEIVER_API_KEY}`. `basic` needs `Authorization: Basic {base64(username:password)}`. The mapping follows ADR-0018.
- The receiver compares SHA-256 digests of the expected and the sent value with `timingSafeEqual`.
- The receiver keeps the raw body bytes for the route and passes them to `Webhook.verify` with `svix-id`, `svix-timestamp`, and `svix-signature`.
- `Webhook.verify` refuses a timestamp more than 5 minutes from the receiver clock.
- A failed auth or signature check gets 401 with code `UNAUTHORIZED` and one fixed message. The reply never says which check failed.
- A 401 stores nothing.
- The request log redacts `authorization`, the API key header, and the three `svix-` signature headers. It never logs a body.
- A log line holds only the request id, route, status code, `svix-id`, and event type.

## Acceptance Criteria

- [ ] AC-1: Each auth option checks its header
  - Given one receiver for each of `none`, `bearer`, `apiKey`, and `basic`, and a validly signed delivery
  - When each receiver gets the delivery with its right header, with no header, and with a wrong header
  - Then the right header gets 204, and each missing or wrong header gets 401 with code `UNAUTHORIZED`
  - And the store holds one event per receiver
- [ ] AC-2: Signature and timestamp
  - Given a receiver with auth type `none`
  - When it gets a delivery with a changed body, a wrong signature, no `svix-signature`, or a timestamp 6 minutes old
  - Then each reply is 401 with the same body as an auth failure, and the store stays empty
- [ ] AC-3: No secret in the logs
  - Given a captured log stream and a receiver with auth type `bearer`
  - When it gets a valid delivery, a wrong token, a bad signature, and a read call with the read token
  - Then no log line holds the auth token, the signing secret, the read token, a signature, or any body field value

## Dependencies

- REQ-501 for the settings. The `svix` SDK 2.11.2 `Webhook` class (ADR-0015).
