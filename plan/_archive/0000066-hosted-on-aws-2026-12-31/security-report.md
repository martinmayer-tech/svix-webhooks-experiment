# Security Report - Production images

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Wave:** not waved
**Version:** 0.24.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low after the fixes. The review found two medium and four low issues, and the audit found one more low issue.
- **Components Reviewed:** service-images, core-api, partner-portal, partner-receiver, partner-bff, webhook-dispatcher, end-to-end
- **Review Scope:** a fresh reviewer read the whole code change and ran probes. No second reviewer checked the fixes.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Caller address | Only a listed address can name the caller, and a forged entry never counts | sound |
| Host check | The BFF reads the raw `Host` header, so a forwarded host does not pass | sound |
| Image content | The build context holds built files only, with no `.env`, test, or source text | sound |
| Image rights | User 65532, no shell, no package manager, and a read-only file system | sound |
| Clear text | An image listens beyond loopback, so it needs a certificate to start | sound |
| Secrets in tests | The Docker command names each setting and never its value | sound |
| Shipped dependencies | `npm audit --omit=dev` found 0 vulnerabilities | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | auth | four services | A proxy that adds the caller port made each connection a new caller (`src/rate-limit.ts`) | Drop the port, and count other text as one caller | fixed |
| S-002 | medium | availability | webhook-dispatcher | A stop during the start had no handler, so the host had to force it (`src/server.ts`) | Set the handlers before the first Svix call | fixed |
| S-003 | low | auth | four services | An IPv4-mapped range passed the width check and trusted every IPv4 address | Require a prefix of 104 or more there | fixed |
| S-004 | low | availability | service-images | A builder with a strict umask made files that the service could not read (`Dockerfile`) | Set the modes in the image | fixed |
| S-005 | low | logs | core-api | The log took its host from `X-Forwarded-Host` | Log the `Host` header that arrived | fixed |
| S-006 | low | tests | end-to-end | An early test exit left containers, and each spec load left a folder | Remove both | fixed |
| S-007 | low | dependency | repo root | `npm audit` lists two moderate faults in `minimatch`, which only ESLint uses | Take the next ESLint tool update | open. No image holds it |

## Risk register

- The code closes R-002 and R-003. For R-001, the start refuses the widest ranges only, so the operator must still choose the right subnets.
- R-004 stays open until row 26 sets one container for `core-api` and one for the portal.
- R-005 stays open. Someone must renew the digest of the base image.

## Before production

1. List only the balancer subnets in `TRUSTED_PROXY_ADDRESSES`.
2. Let only the balancer reach the services.
3. Renew the base image digest on a schedule.
