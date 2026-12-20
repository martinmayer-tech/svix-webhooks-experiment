---
title: "Requirement: REQ-904 - Mac coverage map"
summary: "The Mac run guide gains a North-star coverage table that maps each north-star item to its cloud specs and its Mac check, and a Vitest test keeps it complete."
status: "active"
version: "0.9.0"
---
# Requirement: REQ-904 - Mac coverage map

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Source:** US-004
**Priority:** must-have

## User Story

As an operator, I read one table of checks per north-star item, so that I know the Mac work that remains.

## Functional Requirements

- `docs/mac-run-guide.md` gains a `## North-star coverage` section after `## Checks` and before the first check section. No existing check section moves, so each guide test still cuts its own section.
- The table has the columns `North-star item`, `Cloud specs`, and `Mac check`, in that order.
- A north-star item is one row of the `What the north star asks for` table in `plan/north-star.md`. Today it holds six rows.
- The `North-star item` cell holds the item text as the north star writes it.
- The `Cloud specs` cell names each spec file that proves the item in CI, as a repo-relative path in backticks. The `end-to-end` specs appear in every row they cover.
- The `Mac check` cell links each Mac check section that covers the item, in the form `[{name}](#{anchor})`.
- A row with no Mac check writes `none`, followed by the reason in one short clause.
- `src/end-to-end/tests/unit/test-req-904-mac-coverage-map.test.ts` reads both files. `src/end-to-end/vitest.config.ts` includes `tests/unit/**/*.test.ts`, and `src/end-to-end/package.json` gains a `test` script.
- The test takes each level-2 heading of the guide that ends in `check`. It takes each first cell of the north-star table.
- The test also checks that each cloud spec path in the table exists on disk.

## Acceptance Criteria

- [ ] AC-1: One row per north-star item
  - Given `plan/north-star.md` and `docs/mac-run-guide.md`
  - When the test reads the north-star table and the coverage table
  - Then the coverage table holds one row for each north-star item, with at least one existing cloud spec path in each row
- [ ] AC-2: Every Mac check sits in the table
  - Given the six check sections in the guide
  - When the test collects each level-2 heading that ends in `check`
  - Then each one appears as a link in at least one `Mac check` cell
  - And each link anchor matches a heading in the guide
- [ ] AC-3: A missing check fails the test
  - Given a copy of the guide text with one check link removed from the table, or one north-star row removed
  - When the test runs its checks on that copy
  - Then the check fails and names the missing check or item

## Dependencies

- REQ-806 and the five earlier guide sections, whose tests cut each section at the next level-2 heading.
- REQ-901 to REQ-903 for the `end-to-end` spec paths.
