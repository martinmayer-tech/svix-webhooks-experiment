---
title: "Requirement: REQ-503 - Repeat and schema checks"
summary: "The receiver keeps each message once, checks each payload against its event schema, and caps its store."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-503 - Repeat and schema checks

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Source:** US-003
**Priority:** must-have

## User Story

As a partner, I keep each message once and check its schema, so that retries and bad payloads leave no wrong record.

## Functional Requirements

- After the signature check, a `svix-id` already in the store gets 204 and changes nothing. The schema check does not run for a repeat.
- A body that is not a JSON object gets 400 with code `VALIDATION_ERROR`.
- The receiver checks the parsed body with `validateEvent` from `api-events`. A failure gets 400 with code `VALIDATION_ERROR`, and `details` names each failing path.
- A 400 stores nothing and does not record the `svix-id`.
- A new valid message gets 204 and stores one event with these fields:
  - `id` from `svix-id`, and `eventId` from the payload `id`.
  - `eventType` from `type`, with `occurredAt` and `data` from the payload.
  - `receivedAt` from the receiver clock.
- The store holds at most `RECEIVER_MAX_EVENTS` events. When it is full, the oldest event leaves before the new one enters.
- A body over 256 KiB gets 413 with code `PAYLOAD_TOO_LARGE` before any check runs, and stores nothing.

## Acceptance Criteria

- [ ] AC-1: A repeat keeps one event
  - Given a receiver that stored a delivery with `svix-id` `msg_1`
  - When it gets a second validly signed delivery with `svix-id` `msg_1`
  - Then the reply is 204, and the store holds one event with `id` `msg_1`
- [ ] AC-2: Schema break
  - Given a receiver with auth type `none`
  - When it gets a signed `product.created` delivery with no `data.name`, and a signed body of `[1]`
  - Then each reply is 400 with code `VALIDATION_ERROR`, the first names `/data`, and the store stays empty
- [ ] AC-3: Size bounds
  - Given a receiver with `RECEIVER_MAX_EVENTS` set to 3
  - When it gets four new valid deliveries, then one signed body of 300 KiB
  - Then the store holds the newest three events, and the large body gets 413 with code `PAYLOAD_TOO_LARGE`

## Dependencies

- REQ-502 for the check order. `api-events` for `validateEvent`.
