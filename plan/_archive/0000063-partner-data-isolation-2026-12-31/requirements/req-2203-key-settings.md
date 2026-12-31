---
title: "Requirement: REQ-2203 - Safe key settings"
summary: "A bad key setting stops the start and shows no key."
status: "active"
version: "0.21.0"
---
# Requirement: REQ-2203 - Safe key settings

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I get a clear refusal to start when a key names no partner or two callers share it.

## Functional Requirements

- `CORE_API_PARTNER_KEYS` holds `{partnerId}:{key}` entries with commas between them.
- A partner may hold several keys, so an operator can replace one with no gap.

## Acceptance Criteria

- [x] AC-1: Bad entry
  - Given an entry with no key, a bad partner id, or a key that two callers share
  - When `core-api` starts
  - Then it exits with 1, names the variable, and shows no key
- [x] AC-2: Two keys
  - Given two keys for one partner
  - When each one calls the API
  - Then both see the same records
