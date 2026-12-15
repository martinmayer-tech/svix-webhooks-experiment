---
title: "Requirement: REQ-604 - Empty and error states"
summary: "The page shows a loading, an empty, and an error message, and an error leaves no stale rows."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-604 - Empty and error states

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Source:** US-004
**Priority:** must-have

## User Story

As a partner, I see a plain message when no webhook exists or the BFF fails, so that I know the state.

## Functional Requirements

- A status line shows `Loading webhooks.` while a BFF call runs.
- An empty list shows `No webhooks yet.` in the status line and no rows. An empty filtered list shows the same message.
- These faults show `The webhook service is not reachable.`:
  - A BFF reply other than 200, on any call.
  - A network failure, a CORS refusal, or a reply that is not JSON.
- An error clears the rows, the summary, and the detail, and hides **Older page**.
- A later call that succeeds clears the error and shows its result.

## Acceptance Criteria

- [ ] AC-1: Empty store
  - Given a receiver with no event
  - When the partner opens the page
  - Then the status line shows `No webhooks yet.`, the table holds no row, and the summary shows a total of 0 and `Never`
- [ ] AC-2: BFF failure
  - Given the open page with rows on show
  - When the receiver stops, so the BFF replies 502, and the partner clicks **Refresh**
  - Then the status line shows `The webhook service is not reachable.`, and the table and summary are empty
  - And the same holds when the BFF itself stops
- [ ] AC-3: Loading and recovery
  - Given a page whose BFF list call the test holds open
  - When the partner looks at the page before the call ends
  - Then the status line shows `Loading webhooks.`
  - And after an error, a **Refresh** against a working BFF shows the list and clears the message

## Dependencies

- REQ-602 for the list and the refresh control.

## Tests

The page logic runs in a browser, and the unit suite covers the server only. Playwright system tests in `src/partner-site/tests/system/req-604-empty-and-error-states.spec.ts` cover each criterion.
