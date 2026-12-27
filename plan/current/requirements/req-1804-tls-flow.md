---
title: "Requirement: REQ-1804 - Flow over TLS"
summary: "A delivery reaches the partner page with TLS on each hop."
status: "active"
version: "0.17.0"
---
# Requirement: REQ-1804 - Flow over TLS

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000059-tls
**Source:** US-004
**Priority:** must-have

## User Story

As a partner, I know that a delivery reaches my page over TLS from end to end, so that I can trust the set-up.

## Functional Requirements

- A system test starts the receiver, the BFF, and the site with a private authority.
- The BFF trusts that authority through `NODE_EXTRA_CA_CERTS`.
- The Mac guide runs the receiver over TLS, and Svix trusts the authority through `SSL_CERT_FILE`.

## Acceptance Criteria

- [ ] AC-1: Page over TLS
  - Given a receiver, a BFF, and a site that each hold a certificate
  - When a signed delivery arrives and a user signs in on the page
  - Then the page shows the event, and every call uses `https`
- [ ] AC-2: Unknown authority
  - Given a BFF that does not trust the authority of the receiver
  - When a caller reads the BFF
  - Then the caller gets 502, and the receiver gets no token
