# Security Report - AWS infrastructure as code

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Wave:** not waved
**Version:** 0.25.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low for a trial with made-up data. No critical or high finding.
- **Components Reviewed:** aws-hosting, service-images, core-api
- **Review Scope:** a fresh reviewer read the templates, the code, and the guide, and ran probes. No second reviewer checked the fixes, and no one has deployed the templates.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Open ports | Only the balancer takes calls from the internet, on 443 and its redirect from 80 | sound |
| Roles | Each role names its resources. Only the X-Ray calls and the registry token call use a wildcard | sound |
| Secrets | Each secret value comes from AWS Secrets Manager. No template and no plain setting holds one | sound |
| Containers | No root user, a read-only file system, and no Linux capability | sound |
| Stores | Both Svix stores use encryption and sit in subnets with no internet route | sound |
| Clear text | Every connection between tasks uses TLS. Only loopback carries clear text | sound |
| Shipped dependencies | `npm audit --omit=dev` found 0 vulnerabilities | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | availability | aws-hosting | The AWS Free plan refuses 7 days of database backups, so the system stack would fail (`system.yaml`) | Default to 1 day | fixed |
| S-002 | medium | cost | aws-hosting | A delete in the wrong region reports no fault, and the bill goes on (`docs/aws-guide.md`) | Check the stack first | fixed |
| S-003 | low | secrets | aws-hosting | The guide left secret files on disk and two secrets in the shell | Unset both, and tell the operator to move the files | fixed |
| S-004 | low | availability | aws-hosting | A failed first deploy deleted its own logs | Keep what the first deploy made | fixed |
| S-005 | low | data loss | core-api | Two tasks can share one outbox file if Amazon ECS lets them overlap while the bus is away | Watch the first deploy on AWS, and add a lock on the shared disk if they overlap | open, R-007 |
| S-006 | low | network | aws-hosting | Tasks have public addresses. Security groups close them | Add private subnets and a NAT gateway before real partner data | open, ADR-0061 |
| S-007 | low | access | aws-hosting | Valkey has no password. Only the hub task can reach it | Add one before other tasks share the network | open, ADR-0063 |

## Risk register

- The code closes no risk. R-001 and R-002 stay open until a person deploys the templates.
- R-003 to R-007 stay open with the mitigations in the register.

## Before production

1. Deploy to a test account first, and follow the guide to its end.
2. Move the secret files off the disk.
3. Raise `BackupDays` on a paid plan.
