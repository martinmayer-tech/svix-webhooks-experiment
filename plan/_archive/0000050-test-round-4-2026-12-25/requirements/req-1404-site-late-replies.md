---
title: "Requirement: REQ-1404 - Site late replies"
summary: "The site page counts a list, summary, or detail reply only while its own request is the latest of its kind, and an error state cancels every open request."
status: "active"
version: "0.13.0"
---
# Requirement: REQ-1404 - Site late replies

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Source:** US-004
**Priority:** must-have

## User Story

As a partner, I never see a stale reply overwrite a newer page state, so that the page shows what I last asked for.

## Functional Requirements

- This requirement fixes probe findings C1 and C2 in `src/partner-site/public/app.js`.
- C1: `refresh()` handles the summary reply and the list reply apart. Each reply, success or failure, counts only while its own request is the latest of its kind.
- C1: a failed list reply from an older request no longer clears a newer list. A failed summary reply from an older request no longer clears a newer summary.
- C2: `showError()` moves the summary, list, and detail counters on. Every request open at that moment then counts as stale.
- C2: a detail reply that arrives after an error state never opens the detail. A list or summary reply that arrives after it never fills the page.
- A new request after the error, such as a refresh, counts as normal.
- The page keeps its present texts, element ids, and policy. It gains no inline script and no string that runs as code.
- The unit test lives at `src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts`. It runs the script in a page harness with a fake DOM and a fake `fetch` whose replies the test releases in turn.

## Acceptance Criteria

- [ ] AC-1: A late failed list leaves the newer list
  - Given the page shown with two rows, and a held list call from a refresh
  - When the partner picks `category.created` in the filter, its list returns one row, and then the held list fails
  - Then the page shows the one `category.created` row, the summary, and no error status
- [ ] AC-2: A late detail never opens after an error
  - Given the page shown with two rows, and a held detail call for the first row
  - When a refresh fails, and then the held detail returns
  - Then the status shows the error text, and the detail stays hidden with an empty `detail-id`
- [ ] AC-3: A late success never fills an error state
  - Given the page shown, and a refresh whose summary call fails while the test holds its list call
  - When the held list returns two rows after the error state
  - Then the page shows no rows and the error text
  - And a later refresh that succeeds shows the rows and clears the error

## Dependencies

- REQ-602 for the late reply rule, REQ-603 for the filter, paging, and detail, and REQ-604 for the error state.
- REQ-601 for the page policy and the script checks.
