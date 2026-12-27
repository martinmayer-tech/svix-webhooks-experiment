---
title: "Requirement: REQ-2102 - Clean input"
summary: "Text and header names that Svix refuses get 400."
status: "active"
version: "0.20.0"
---
# Requirement: REQ-2102 - Clean input

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I get a clear error for text or a header name that Svix refuses, so that I can fix it.

## Functional Requirements

- A partner name and a description refuse control characters and lone surrogates.
- `Cookie`, `Forwarded`, `Via`, `X-Real-IP`, and each `X-Forwarded-` name join the reserved header names.

## Acceptance Criteria

- [ ] AC-1: Text
  - Given a name or a description with U+0000, U+0085, or a lone surrogate
  - When the caller sends it
  - Then the reply is 400 that names the field
- [ ] AC-2: Header names
  - Given each new reserved name in any letter case
  - When a partner sends it as `headerName`
  - Then the reply is 400 that names `auth.headerName`
