---
title: "Requirement: REQ-303 - Svix sender"
summary: "The sender creates one Svix message per event in every application and treats 409 as sent."
status: "active"
version: "0.4.0"
---
# Requirement: REQ-303 - Svix sender

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Source:** US-003
**Priority:** must-have

## User Story

As a partner, I get one Svix message for each `core-api` change, so that my endpoints receive webhooks.

## Functional Requirements

- The sender lists every Svix application, page by page, once per batch.
- For each event and each application, it creates one message with `eventType` set to `detail.type`, `eventId` set to `detail.id`, and `payload` set to `detail`.
- Each create sends the idempotency key `detail.id`.
- A 2xx or 409 response counts as sent. Any other response or a thrown error counts as failed.
- An event succeeds only when every application send counts as sent.
- With no application, every event succeeds and the batch log counts it as skipped.
- The Svix client sets a 5 s request timeout.

## Acceptance Criteria

- [ ] AC-1: Fan-out
  - Given a Svix client fake with 2 applications and an `order.created` event
  - When the sender sends it
  - Then each application gets one message with the event's type, id, and `detail` as payload
- [ ] AC-2: Repeat is one message
  - Given a Svix client fake that returns 409 for a known `eventId`
  - When the sender sends the same event twice
  - Then both calls report success
- [ ] AC-3: No application
  - Given a Svix client fake with no applications
  - When the sender sends one event
  - Then it makes no create call and reports success with the event counted as skipped

## Dependencies

- REQ-304 for the Svix settings. REQ-302 calls the sender.
