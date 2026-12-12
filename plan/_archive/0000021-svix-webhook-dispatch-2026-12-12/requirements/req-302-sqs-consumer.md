---
title: "Requirement: REQ-302 - SQS consumer"
summary: "The dispatcher long-polls SQS, validates each EventBridge event, and deletes it only after a send succeeds."
status: "active"
version: "0.4.0"
---
# Requirement: REQ-302 - SQS consumer

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Source:** US-002
**Priority:** must-have

## User Story

As the platform, I read each EventBridge event from an SQS queue, so that no event needs a public endpoint.

## Functional Requirements

- The consumer calls `ReceiveMessage` with `MaxNumberOfMessages` 10 and `WaitTimeSeconds` from `SQS_WAIT_SECONDS`.
- It parses each body as an EventBridge event and checks that `source` is `core-api`.
- It validates `detail` with `validateEvent` from `api-events`, and checks that `detail-type` equals `detail.type`.
- A valid event goes to the sender (REQ-303). The consumer deletes the message only when the sender reports success.
- A sender failure leaves the message on the queue. SQS returns it after the visibility timeout.
- A body that fails parsing, the source check, or its schema gets one error log line with the SQS message id, then a delete.
- Each batch logs one info line with counts received, sent, skipped, and failed. No log line holds a payload.
- A failed `ReceiveMessage` gets an error log line and a 1 s wait before the next poll.
- `stop()` ends the loop after the current batch.

## Acceptance Criteria

- [ ] AC-1: Valid batch
  - Given an SQS client fake with 3 valid events
  - When the consumer runs one batch
  - Then the sender gets 3 events in queue order, and the consumer deletes all 3 messages
- [ ] AC-2: Failure keeps the message
  - Given an SQS client fake with 2 valid events, and a sender that fails the second
  - When the consumer runs one batch
  - Then it deletes only the first message, and logs one failure with the event id and type
- [ ] AC-3: Invalid body and privacy
  - Given an SQS client fake with one non-JSON body and one `customer.created` event with a missing field and a fake email
  - When the consumer runs one batch
  - Then it deletes both, sends neither, and no log line holds the email or the customer name

## Dependencies

- `api-events` for `validateEvent`. REQ-303 for the sender. REQ-304 for the queue settings.
