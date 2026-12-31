---
title: "Requirement: REQ-2502 - One image for each service"
summary: "Each service has a small image that runs without root."
status: "active"
version: "0.24.0"
---
# Requirement: REQ-2502 - One image for each service

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Source:** US-002
**Priority:** must-have

## User Story

As an operator, I get one small image for each service, so that a container host can run it.

## Functional Requirements

- `npm run images` builds six images from the built folders, with no install step.
- Each image listens on every address, so it needs a certificate to start.
- Each image holds a health check command for the container host.

## Acceptance Criteria

- [ ] AC-1: Locked down
  - Given an image, a certificate, and settings
  - When it runs with a read-only file system and no Linux capability
  - Then it answers over TLS as user 65532, and the image is under 250 MB
- [ ] AC-2: Starts and stops
  - Given an image
  - When it starts with no settings, or gets `SIGTERM` while it runs
  - Then it names a missing setting and exits with 1, or exits with 0 within 10 s
- [ ] AC-3: Health check
  - Given a container
  - When the host runs the health check command
  - Then the command exits with 0 when the service answers, and with 1 when it does not
