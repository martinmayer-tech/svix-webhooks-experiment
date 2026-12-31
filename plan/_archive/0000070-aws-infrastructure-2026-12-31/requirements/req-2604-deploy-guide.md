---
title: "Requirement: REQ-2604 - Deploy guide"
summary: "One guide leads from an empty account to a delivered webhook and back."
status: "active"
version: "0.25.0"
---
# Requirement: REQ-2604 - Deploy guide

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Source:** US-004
**Priority:** must-have

## User Story

As an operator, I follow one guide from an empty account to a delivered webhook and back to an empty account.

## Functional Requirements

- `docs/aws-guide.md` holds each command in order.
- `npm run make-secrets` prints the secret values of the system as JSON, for one AWS CLI call.

## Acceptance Criteria

- [ ] AC-1: Secrets
  - Given a real Svix server that uses the made signing secret
  - When a client sends the made Svix token
  - Then Svix accepts it
- [ ] AC-2: Guide matches
  - Given the guide and the templates
  - When a test reads both
  - Then each stack, parameter, and output that the guide names exists
