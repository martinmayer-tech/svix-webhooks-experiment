---
title: "Requirement: REQ-407 - Mac portal check"
summary: "The Mac run guide lists the portal checks against the Compose Svix server."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-407 - Mac portal check

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Source:** US-005
**Priority:** must-have

## User Story

As a partner, I use a web page for these tasks, so that I need no API client.

## Functional Requirements

- `docs/mac-run-guide.md` gains a portal section.
- The section starts Svix from the dispatcher Compose file and the portal with an operator token from the shell.
- It creates a partner with `curl`, opens the page, and registers a Bearer endpoint.
- It checks a delivery to a local receiver with the Bearer header.
- No step writes a token to a file in the repo.

## Acceptance Criteria

- [ ] AC-1: Guide section
  - Given `docs/mac-run-guide.md`
  - When a reader follows the portal section
  - Then each step names its command and its expected output
- [ ] AC-2: Delivery check
  - Given Svix from the Compose file with the host address in its allowlist
  - When the reader registers a Bearer endpoint and sends a test message
  - Then the guide states the expected `Authorization` header at the receiver

## Dependencies

- REQ-401 to REQ-406.
