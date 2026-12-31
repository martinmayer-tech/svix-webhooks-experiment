# Security Report - Failure drills

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000069-failure-drills
**Wave:** not waved
**Version:** 0.28.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low. No finding is open.
- **Components Reviewed:** webhook-dispatcher, aws-hosting, partner-portal
- **Review Scope:** a fresh reviewer read the change for faults and data loss before the last fixes. No second reviewer checked the fixes. Tests cover the code fixes.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Data in logs | The new log lines hold ids, types, and counts only | sound |
| Partner separation | A resend goes to one endpoint of the same partner application | sound |
| Operator commands | The list command prints no customer data | sound |
| Shipped dependencies | `npm audit --omit=dev` found 0 vulnerabilities, and the change adds none | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | high | availability | webhook-dispatcher | A slow Svix got up to 19 resends of one event for each partner | Remember each resend for 30 minutes | fixed |
| S-002 | high | data loss | webhook-dispatcher | A resend could end the automatic tries of a partner that was down | Wait 5 minutes for a late try | fixed |
| S-003 | medium | integrity | aws-hosting | The guide promised no repeats after a database restore | State the repeats, and tell each partner first | fixed |
| S-004 | medium | availability | aws-hosting | A long replay delays live events | Replay in parts | documented |
| S-005 | medium | availability | aws-hosting | Svix could use every database connection | Limit its pool to 50 | fixed |
| S-006 | medium | data handling | aws-hosting | The archive holds customer names and addresses for 14 days | Amazon EventBridge encrypts it, and the template limits it to 14 days | accepted |

## Risk register

- R-001 and R-002 stay open with a smaller chance after S-001 and S-002.
- R-003 stays open. Two alarms and an email lead to the replay steps.

## Before production

1. Replay one period in the AWS account, as the Mac guide says.
2. Close backlog entry 0000071, which covers the database restore.
