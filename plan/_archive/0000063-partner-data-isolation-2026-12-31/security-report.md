# Security Report - Partner data isolation

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Wave:** not waved
**Version:** 0.21.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low on one host after the fixes, and medium behind a shared proxy until row 25 closes S-009. The review found three medium issues and no higher one.
- **Components Reviewed:** core-api, api-events, webhook-dispatcher
- **Review Scope:** the whole code change, read and probed by a fresh reviewer

No probe let a partner read, change, or detect a record of another partner. No event reached the wrong partner. No second reviewer checked the fixes. The agent that wrote them tested them.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Foreign ids | 1,330 paired requests gave the same status, headers, and body as unknown ids | sound |
| Lists | Extra, repeated, and `__proto__` parameters never widen the scope | sound |
| Keys | No error shows a key. The comparison has no early exit | sound |
| Catalogue | Each of the six writes gives 403 | sound |
| Dispatch | An unknown or missing partner reaches nobody | sound |
| Tests | 15 of 19 mutations failed a test. The fixes add tests for the other four | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | availability | core-api | In an outage, one partner could push the events of others out of the outbox | Drop from the largest owner | fixed |
| S-002 | medium | availability | core-api | One partner could fill the memory of the shared process | Cap the records of each partner | fixed, 10,000 customers and 10,000 orders |
| S-003 | low | configuration | core-api | Entries with a wrong separator started as one key | Accept visible ASCII only, with 16 characters or more | fixed |
| S-004 | low | isolation | api-events | An envelope could name another partner than its record | Refuse it in the validator | fixed |
| S-005 | low | availability | core-api, docs | The upgrade note covered one order only, and an older event left no trace | State the order and log the event | fixed |
| S-006 | low | tests | core-api, webhook-dispatcher | The route test used a hand-made list, and four mutations passed | Compare with the real routes | fixed |
| S-007 | low | disclosure | core-api | Reply time gave a hint of the total customer count | Index the records by partner | fixed |
| S-008 | info | configuration | core-api | A blank partner key passed to `buildApp` worked | Refuse it | fixed |
| S-009 | medium | availability | core-api | Partners behind one proxy share the wrong-key count. ADR-0045 already records it | Add a trusted proxy address | open, roadmap row 25 |

The reviewer also named docs that the living docs unit had not reached in its copy. The branch holds them now.

## Before production

- Close S-009 before two partners share a proxy or a load balancer.
- Give each partner its own key, and at least 16 random characters.
