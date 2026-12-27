---
title: "Requirement: REQ-2101 - Public hosts"
summary: "The portal refuses a host with any private address, or with none."
status: "active"
version: "0.20.0"
---
# Requirement: REQ-2101 - Public hosts

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I know that no partner can register a name that points inside my network, so that Svix is not the only guard.

## Functional Requirements

- The portal asks DNS for the A and AAAA records of a host name before it stores the endpoint.
- One private address refuses the host. So does no address, a DNS fault, or no answer within 3 s.
- Each refusal gives the same 400 text.
- `PORTAL_ALLOW_PRIVATE_HOSTS=true` skips the check. `PORTAL_ALLOW_HTTP` opens `http` only.

## Acceptance Criteria

- [x] AC-1: Private name
  - Given a name whose records hold one public and one private address
  - When a partner registers it
  - Then the reply is 400 for `url`, and Svix gets no call
- [x] AC-2: Doubt
  - Given a name with no record, a DNS fault, or a DNS server that never answers
  - When a partner registers it
  - Then the reply is the same 400 within 3 s
- [x] AC-3: Two switches
  - Given `PORTAL_ALLOW_HTTP` on and `PORTAL_ALLOW_PRIVATE_HOSTS` off
  - When a partner registers `http://127.0.0.1/` and `http://hooks.example.com/`
  - Then the first gets 400 and the second gets 201
