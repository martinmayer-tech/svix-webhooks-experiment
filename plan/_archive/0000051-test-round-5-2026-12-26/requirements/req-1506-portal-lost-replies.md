---
title: "Requirement: REQ-1506 - Portal lost replies"
summary: "After a create whose Svix reply never arrives, the portal deletes the leftover by a value only that request sent, or logs the failed undo."
status: "active"
version: "0.14.0"
---
# Requirement: REQ-1506 - Portal lost replies

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Source:** US-006
**Priority:** must-have

## User Story

As a partner, I never find a leftover endpoint or account after a failed create, so that a retry makes exactly one.

## Functional Requirements

- This requirement fixes probe findings B9, C1, and C3 in `partner-portal` (ADR-0042).
- `createEndpoint` and `createApplication` in the Svix port each take a new `uid` argument, a random UUID per request.
- `deleteEndpoint` and `deleteApplication` accept that `uid` in place of the Svix id. Svix v1.105.0 allows it.
- A create that fails with a 4xx Svix status starts no undo. Any other failure starts one.
- The undo tries at once, then 1 s, 5 s, and 15 s after the failure. It ends at the first delete that finds the record.
- After a lost connection or a 5xx, the 502 waits for the first try, for at most 1 s.
- After a timeout, the 502 goes out at once. The undo then makes 3 tries, at 1 s, 5 s, and 15 s. The reply stays inside the 6 s of REQ-1402.
- If the last try fails with anything but 404, one `webhook service undo failed` line shows the delete operation, the Svix HTTP status, and the partner id.
- If the last try gets 404, one `webhook service create unconfirmed` warning shows the create operation and the partner id. Svix may still apply that create later.
- No line and no reply holds the `uid`, the token, or the URL.
- A partner create has no partner id until Svix answers, so the lines before that hold none. A failed undo after a failed token hash write holds the id.
- A stop cancels the waits and takes at most 1 s for the undos. An undo that had no try yet gets one.
- A create still in flight when the last client has gone gets 500 ms to end, and then one delete by its `uid`.
- Each undo still open then logs one line. It is the warning after a 404, and the failed line in any other case.
- The delete after a failed header or enable call goes through `undoQuietly` and logs its failure.
- An auth change whose metadata write fails without a 4xx status writes the old metadata back.
- `buildApp` takes the wait times as an option, so a test needs no real 15 s.
- The test lives at `src/partner-portal/tests/unit/test-req-1506-portal-lost-replies.test.ts`.

## Acceptance Criteria

- [ ] AC-1: A lost create reply leaves nothing behind
  - Given a fake Svix that stores a create and then drops the connection, and an older endpoint with the same URL
  - When a partner registers an endpoint and an operator creates a partner
  - Then each reply is 502 `UPSTREAM_ERROR`, and the lists hold the older endpoint and no new record
  - And a retry makes exactly one
- [ ] AC-2: A create that Svix applies late goes too
  - Given a fake Svix that applies the create after the first delete got 404
  - When the next try runs
  - Then the undo deletes that record and logs no line
  - And four tries that all get 404 log one `webhook service create unconfirmed` warning
  - And a create that Svix refused with 422 starts no undo
- [ ] AC-3: A failed undo shows in the log
  - Given a fake Svix that fails each delete with 503
  - When a create loses its reply, and when a header write fails
  - Then the log holds one `webhook service undo failed` line for each, with `deleteEndpoint` and 503
  - And no line holds the `uid` or the endpoint secret

## Dependencies

- REQ-1302 and ADR-0036 for the undo of a half-done change.
- REQ-1402 and ADR-0038 for the single Svix try and the 6 s bound.
- ADR-0042 for the `uid`, the tries, and the leftover that can remain.
