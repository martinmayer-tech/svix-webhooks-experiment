---
title: "Requirement: REQ-2601 - Start on a container host"
summary: "A task makes its own certificate, and core-api keeps its guard on a local disk."
status: "active"
version: "0.25.0"
---
# Requirement: REQ-2601 - Start on a container host

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Source:** US-002
**Priority:** must-have

## User Story

As an operator, I start each image with no certificate file of my own, so that the load balancer reaches it over TLS.

## Functional Requirements

- Each image holds a command that writes a self-signed certificate and its key to a task volume.
- `EVENT_OUTBOX_GUARD_FOLDER` moves the guard socket of `core-api` to a local folder. Unset keeps it beside the file.

## Acceptance Criteria

- [ ] AC-1: Certificate
  - Given an empty task volume and a read-only file system
  - When the command runs as user 65532
  - Then a second container of the same image starts with that certificate and serves HTTPS
- [ ] AC-2: Guard folder
  - Given an outbox file on a disk that takes no socket
  - When `core-api` starts with `EVENT_OUTBOX_GUARD_FOLDER` set
  - Then it keeps its events in the file, and a second process on the same host still stops
