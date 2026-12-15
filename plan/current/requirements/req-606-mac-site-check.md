---
title: "Requirement: REQ-606 - Mac site check"
summary: "The Mac run guide lists the site check in a desktop browser against the Compose Svix server."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-606 - Mac site check

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Source:** US-006
**Priority:** must-have

## User Story

As a partner, I open the site from the Mac guide, so that the cloud gaps get checked.

## Functional Requirements

- `docs/mac-run-guide.md` gains a `Partner site check` section and a row in its check table.
- The section holds the parts Set up, Run, Check, and Clean up, in that order. Each step that runs a command names its expected output.
- The set-up follows the receiver check. It starts Svix from the dispatcher Compose file with the host address in its allowlist, and starts the portal.
- The run creates a partner and registers a Bearer endpoint on `http://host.docker.internal:3300/webhooks`. It reads the signing secret into a shell variable.
- It starts the receiver with `HOST=0.0.0.0`, and the BFF with `BFF_ALLOWED_ORIGIN=http://127.0.0.1:3500`.
- It starts the site with `SITE_BFF_URL=http://127.0.0.1:3400` on loopback.
- It sends one `product.created` message through Svix.
- The check opens `http://127.0.0.1:3500` in Safari and in Chrome. The reader sees the event row and opens its payload.
- The clean-up stops each process it started, removes the containers, and unsets each secret variable.
- No step writes a secret or token to a file in the repo.
- `src/partner-site/tests/unit/test-req-606-mac-site-check.test.ts` reads the section. It follows `src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts`.

## Acceptance Criteria

- [ ] AC-1: Guide section
  - Given `docs/mac-run-guide.md`
  - When a reader follows the site section
  - Then it holds set-up, run, check, and clean-up parts, and each step that runs a command names its expected output
  - And no step writes a secret or token to a file
- [ ] AC-2: Browser check
  - Given Svix from the Compose file, a receiver on `0.0.0.0:3300`, a BFF on `127.0.0.1:3400`, and a site on `127.0.0.1:3500`
  - When the reader sends one `product.created` message and opens the site in Safari and in Chrome
  - Then the guide states that the page lists the event with resource `product` and shows its payload

## Dependencies

- REQ-601 to REQ-605. The Svix Compose file from ADR-0015. `partner-portal` for endpoint registration.
