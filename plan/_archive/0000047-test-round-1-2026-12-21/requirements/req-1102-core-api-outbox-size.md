---
title: "Requirement: REQ-1102 - core-api outbox size"
summary: "The outbox splits each PutEvents batch by entry count and by request bytes, so a large order never makes a call over 256 KB."
status: "active"
version: "0.10.0"
---
# Requirement: REQ-1102 - core-api outbox size

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I get an event for every write, however large the order, so that no webhook goes missing.

## Functional Requirements

- This requirement fixes probe finding B1.
- The drainer takes events from the outbox head in write order. A batch holds at most 10 entries and at most 262,144 request bytes.
- The entry size is the UTF-8 byte length of `Source`, `DetailType`, and `Detail`, plus 14 bytes for the time. Entries carry no `Resources`, so they add 0 bytes. `EventBusName` and `TraceHeader` add nothing, as AWS counts.
- The drainer closes a batch before the entry that would take it past either limit. A batch always holds at least one entry.
- The size rule lives in one exported function, so the unit test can check it.
- Retry, backoff, the 5-try limit, the drop log line, and the 10,000-event cap stay as REQ-003 of feature 0000020 sets them.
- A retried event goes back to the outbox head, so write order holds inside and across batches.
- The unit test lives at `src/core-api/tests/unit/test-req-1102-core-api-outbox-size.test.ts`. Its fake client refuses each call whose counted size passes 262,144 bytes, as AWS does.

## Acceptance Criteria

- [ ] AC-1: Ten large orders all publish
  - Given an app with an outbox on a size-checking fake client, and 100 products with 200-character names
  - When ten `POST /api/v1/orders` calls of 100 lines each arrive at once
  - Then each returns 201, and the fake records ten `order.created` entries in write order
  - And no call passes 262,144 bytes, and the log holds no `event dropped` line
- [ ] AC-2: Split by bytes and by count
  - Given an outbox on a recording fake client
  - When the test queues 5 events of 100 KB each, and then 23 small events
  - Then the calls carry 2, 2, 10, 10, and 4 entries, in write order
  - And the third call holds the fifth large event and the first 9 small events
- [ ] AC-3: The size rule counts bytes
  - Given one entry whose `Detail` holds the two-byte character `é`
  - When the size function counts it
  - Then the result equals the UTF-8 bytes of `Source`, `DetailType`, and `Detail`, plus 14
  - And a batch that counts exactly 262,144 bytes goes in one call, while one more byte splits it

## Dependencies

- REQ-003 of feature 0000020 for the drainer, retry, and drop rules. ADR-0010 for the outbox.
- REQ-002 of feature 0000020 for the order event shape.
- Assumption A-001 in the risk register for the AWS size rule.
