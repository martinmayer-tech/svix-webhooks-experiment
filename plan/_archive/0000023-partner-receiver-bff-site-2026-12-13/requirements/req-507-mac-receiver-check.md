---
title: "Requirement: REQ-507 - Mac receiver check"
summary: "The Mac run guide lists the receiver and BFF checks against the Compose Svix server."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-507 - Mac receiver check

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Source:** US-007
**Priority:** must-have

## User Story

As a partner, I run the receiver and BFF from the Mac guide, so that the cloud gaps get checked.

## Functional Requirements

- `docs/mac-run-guide.md` gains a `Partner receiver and BFF check` section and a row in its check table.
- The section starts Svix from the dispatcher Compose file with the host address in its allowlist, as the portal check does.
- It starts the portal, creates a partner, and registers a Bearer endpoint on `http://host.docker.internal:3300/webhooks`.
- It reads the signing secret from the portal into a shell variable.
- It starts the receiver with `HOST=0.0.0.0`, so that Svix in a container reaches it through `host.docker.internal`.
- It starts the BFF against the receiver on `127.0.0.1:3300`.
- It sends one schema-valid `product.created` message and reads it back through the BFF.
- No step writes a secret or token to a file in the repo.
- A unit test reads the section, as the portal check test does.

## Acceptance Criteria

- [ ] AC-1: Guide section
  - Given `docs/mac-run-guide.md`
  - When a reader follows the receiver section
  - Then it holds set-up, run, check, and clean-up parts, and each step that runs a command names its expected output
  - And no step writes a secret or token to a file
- [ ] AC-2: Delivery check
  - Given Svix from the Compose file with the host address in its allowlist, and a receiver on `0.0.0.0:3300`
  - When the reader registers a Bearer endpoint on `http://host.docker.internal:3300/webhooks` and sends a test message
  - Then the guide states that `GET /v1/webhooks` on the BFF lists the event with `resource` `product`

## Dependencies

- REQ-501 to REQ-506.
