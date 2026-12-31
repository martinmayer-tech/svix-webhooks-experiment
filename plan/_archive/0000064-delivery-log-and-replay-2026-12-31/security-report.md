# Security Report - Delivery log and replay

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Wave:** not waved
**Version:** 0.22.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low after the fixes. The review found one high, two medium, and three low issues.
- **Components Reviewed:** partner-portal, api-events
- **Review Scope:** the whole code change, read and probed by a fresh reviewer on real Svix

No probe let a partner read or repeat a delivery of another partner. No second reviewer checked the fixes. The agent that wrote them tested them.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Isolation | A foreign endpoint, message, or cursor gives 404 or an empty page | sound |
| Ids that reach Svix | A cursor of any length but 27 crashes a Svix handler, and the portal refuses it. Other ids of 1 to 64 characters give 404 | sound |
| Page | Text goes through `textContent`, under a strict policy | sound |
| Logs | No line holds a response text or a query | sound |
| Response size | Svix cuts a 5 MB body to 20,000 characters, and the portal to 1,000 | sound |
| Tests | Four of six mutations failed a test. The fixes add a test for the fifth, and remove the redundant check of the sixth | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | high | availability | partner-portal | A retry or replay that fails ends the automatic retries of each message in Svix | Guard the replay and warn the partner | fixed for a broken receiver, documented for a retry |
| S-002 | medium | availability | partner-portal | More endpoints gave one partner more replays | Add a limit for each partner | fixed, five a minute |
| S-003 | medium | availability | partner-portal | Parallel log pages opened 1,500 Svix reads and slowed other partners to about 1 s | Bound the reads of each partner | fixed, 10 at once |
| S-004 | low | disclosure | partner-portal | The fault text showed if an internal name resolves | Show one fixed text | fixed |
| S-005 | low | correctness | partner-portal | The page could show rows of another filter | Clear the rows first | fixed |
| S-006 | low | correctness | partner-portal | A replay that Svix fails still uses up the minute | Release it after a 4xx | accepted. Svix may have started the replay |

## Before production

- Tell partners to send a test event before a retry.
