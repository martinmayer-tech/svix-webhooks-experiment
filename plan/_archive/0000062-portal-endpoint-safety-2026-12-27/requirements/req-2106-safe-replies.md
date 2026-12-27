---
title: "Requirement: REQ-2106 - Safe replies"
summary: "No cache keeps a secret, and the page policy has no gap."
status: "active"
version: "0.20.0"
---
# Requirement: REQ-2106 - Safe replies

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Source:** US-006
**Priority:** must-have

## User Story

As a partner, I know that no cache keeps my token or signing secret.

## Functional Requirements

- A reply with a token or a signing secret carries `Cache-Control: no-store`.
- The page policy holds `base-uri 'none'` and `form-action 'none'`.

## Acceptance Criteria

- [x] AC-1: Secrets
  - Given an onboarding, a reissue, and a signing secret read
  - When each one answers
  - Then each reply carries `no-store`
- [x] AC-2: Policy
  - Given the page
  - When a browser loads it
  - Then the policy holds both directives, and the forms still work
