# Security Report - Durable event outbox

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000060-durable-outbox
**Wave:** not waved
**Version:** 0.18.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low after the fixes. No run lost the event of an answered write.
- **Components Reviewed:** core-api
- **Review Scope:** the outbox file, the drainer, and the settings, by a fresh reviewer with probes

The review found four medium, five low, and two informational findings. The agent fixed ten and accepted one.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Crash | 101 `SIGKILL` rounds, with 23,141 answered events. None got lost or left its order | sound |
| Disk faults | 200 runs with 838 faults. Each file matched the model after a clean close | sound |
| Stop | A write that ended 5 s into the stop got its 201, and its event reached the file | sound |
| Descriptors | 34 before and 34 after 300 rewrites and 50 failed ones | sound |
| Draft file | It opens with mode 0600 and refuses a planted link | sound |
| Logs | No customer data and no path in a line | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | dos | core-api | A nearly full disk stopped the restart, and a failed draft filled the disk | Append in place, and delete the draft | fixed |
| S-002 | medium | data loss | core-api | Two starts at once after a crash could both hold the file | Replace the socket in one step, then check it | fixed |
| S-003 | medium | data loss | core-api | After a passing disk fault, events stayed in memory until the next write | Try again on a timer | fixed |
| S-004 | medium | data loss | core-api | An AWS fault reported for each entry dropped events after 3 s | Use up no try for those codes | fixed |
| S-005 | low | config | core-api | The guard depended on a shared temp folder | Put the socket beside the file | fixed |
| S-006 | low | dos | core-api | One event that AWS refuses blocked the queue for good | Send it alone, then drop it after 5 tries | fixed |
| S-007 | low | duplicate | core-api | A bus that answers after 5 s gets the same event again and again | State it in the docs | accepted. Consumers drop a repeat by id |
| S-008 | low | data exposure | core-api | The copy of a damaged file followed a planted link | Use a unique name, and refuse one that exists | fixed |
| S-009 | low | dos | core-api | Some damaged lines stopped the start | Count them as damaged | fixed |
| S-010 | info | data loss | core-api | An answer with no results counted as sent | Ask for one result per entry | fixed |
| S-011 | info | data loss | core-api | A wrong path to a one-line file emptied that file | Keep a copy | fixed |

The agent ran the reviewer's scripts on the repaired code:

- 69 `SIGKILL` rounds with 15,265 answered events lost none.
- 200 runs with 584 disk faults ended with no mismatch.
- 16 pairs of starts at once never held one file twice.
- A disk with 4.4 MB free and 6 MB waiting recovered and started again.

No second reviewer checked the repairs.

## Risk register

- R-001 to R-006 stay open as stated limits. R-002 now also covers S-007.

## Before production

- Put the file on a local disk that outlives the process. A container needs a volume.
- Encrypt that disk, because the file holds customer names and emails while an event waits.
- Alert on `event bus call failed, events wait` and on `event outbox file fault`.
