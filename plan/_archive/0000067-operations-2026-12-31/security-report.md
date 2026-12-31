# Security Report - Operations

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000067-operations
**Wave:** not waved
**Version:** 0.26.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low for a trial with made-up data. No critical or high security finding.
- **Components Reviewed:** aws-hosting, tracing, core-api, webhook-dispatcher
- **Review Scope:** a fresh reviewer read the templates, the trace rule, and the guide. No second reviewer checked the fixes, and no one has deployed the templates.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Trace trust | Only a loopback caller with no forwarding header keeps its trace. The balancer always adds `X-Forwarded-For` | sound |
| Hidden requests | The sampler ignores the flag of the caller | sound |
| Span content | A link holds ids only, and the export drops the status message | sound |
| Customer data | The list of stuck events prints the time, id, type, and partner id | sound |
| Forged alarms | The reviewer found no way for a caller to write a counted log message | sound |
| Shipped dependencies | `npm audit --omit=dev` found 0 vulnerabilities | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | availability | aws-hosting | No alarm started early when Svix refused events | Watch the failed events | fixed |
| S-002 | medium | data loss | core-api | The outbox alarm ended while the fault went on, and a restart then loses events | Repeat the log line each minute | fixed |
| S-003 | low | availability | aws-hosting | Lost traces of the collector and of partner tasks raised no alarm | Count both | fixed |
| S-004 | low | data loss | aws-hosting | The guide could lead an operator to start the wrong task, which deletes the records | Name the task and the effect | fixed |
| S-005 | low | access | tracing | A proxy on the same host with no forwarding header makes its callers look local | Keep the balancer in front | open, R-005 |
| S-006 | low | availability | webhook-dispatcher | The dispatcher deletes an event that it refuses. An alarm starts, but the event is gone | Keep refused events, in roadmap row 29 | open |

## Risk register

- R-002 has a test that compares each filter with the source.
- R-001, R-003, and R-004 stay open until a person deploys the templates.

## Before production

1. Confirm the email, and follow the first check of the operations guide.
2. Run the redrive once on a test account.
