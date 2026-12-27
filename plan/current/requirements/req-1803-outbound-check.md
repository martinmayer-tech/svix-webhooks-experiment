---
title: "Requirement: REQ-1803 - Outbound check"
summary: "A service refuses to send a secret to a remote host in clear text."
status: "active"
version: "0.17.0"
---
# Requirement: REQ-1803 - Outbound check

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000059-tls
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I can't send a token to a remote host in clear text, so that no credential leaks.

## Functional Requirements

- `RECEIVER_URL` in the BFF, `SVIX_SERVER_URL` in the dispatcher and the portal, and `SITE_BFF_URL` in the site take `https`, or `http` to a loopback host.
- The BFF treats a redirect from the receiver as a failed read, so its token goes to one place only.

## Acceptance Criteria

- [ ] AC-1: Clear text to a remote host
  - Given a URL with `http` and a host that is not loopback
  - When the service starts
  - Then it stops with a line that names the setting and holds no value
  - And `https` to any host, and `http` to a loopback host, still start
- [ ] AC-2: Redirect
  - Given a receiver that answers with a redirect
  - When a caller reads the BFF
  - Then the caller gets 502, and no other host gets a request
  - And a redirect from Svix fails the call of the portal or the dispatcher in the same way
