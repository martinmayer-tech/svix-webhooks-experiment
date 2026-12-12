---
title: "Requirement: REQ-301 - Event type registry"
summary: "At start the dispatcher creates or updates the 11 event types in Svix with their schemas."
status: "active"
version: "0.4.0"
---
# Requirement: REQ-301 - Event type registry

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Source:** US-001
**Priority:** must-have

## User Story

As a partner, I see the 11 event types and their schemas in Svix, so that I can choose what to receive.

## Functional Requirements

- At start, before the first poll, the dispatcher upserts each of the 11 types in `EVENT_TYPES` from `api-events`.
- Each type carries a one-line description and its JSON Schema from `api-events` under `schemas["1"]`.
- The dispatcher calls create first. On 409 it calls update with the same body.
- The registry retries a failed upsert with backoff from 500 ms, doubling, up to 5 tries in all.
- After the fifth failed try, the start stops with exit code 1 and a message that names the Svix server URL, never the token.

## Acceptance Criteria

- [ ] AC-1: First start
  - Given a Svix client fake that holds no event types
  - When the registry runs
  - Then it creates 11 types, one per entry in `EVENT_TYPES`, each with its schema under `schemas["1"]`
- [ ] AC-2: Restart updates
  - Given a Svix client fake that returns 409 on create for every type
  - When the registry runs
  - Then it updates all 11 types with the same body and reports success
- [ ] AC-3: Svix unreachable
  - Given a Svix client fake that always throws
  - When the registry runs
  - Then it tries 5 times with waits of 500, 1000, 2000, and 4000 ms, then rejects with an error that names no token

## Dependencies

- `api-events` for `EVENT_TYPES` and the schemas. REQ-304 for the Svix settings.
