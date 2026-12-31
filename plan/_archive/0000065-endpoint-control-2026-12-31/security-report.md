# Security Report - Endpoint control

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000065-endpoint-control
**Wave:** not waved
**Version:** 0.23.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low after the fixes. The reviews found two medium and four low issues.
- **Components Reviewed:** partner-portal, end-to-end
- **Review Scope:** a fresh reviewer read the whole code change. The agent then read the fixes again and found S-006.

No second reviewer checked the fixes. The agent that wrote them tested them.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Stored secret | A new URL without `auth` gives 400 when Svix stores a header or the metadata names an auth type | sound |
| Write order | The headers go before the URL, so a new URL never gets the old secret | sound |
| Isolation | Another partner gets 404 on all three routes, and Svix gets no write | sound |
| Host check | A new URL and a turn-on both pass the check of ADR-0050 | sound |
| Input | The body check refuses unknown fields, an empty body, and each value that a registration refuses | sound |
| Page | Text goes through `textContent`. The secret shows after a click only, and a close clears it | sound |
| Logs | No line holds a secret, a header value, or a body | sound |
| Dependencies | The change adds none | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | disclosure | partner-portal | Two changes at once could join the URL of one with the secret of the other (`src/app.ts`) | Run one change of an endpoint at a time | fixed in one process. Two processes stay open, see below |
| S-002 | medium | correctness | partner-portal | After a rotation with a lost reply, the page showed the old secret as the current one (`public/app.js`) | Clear the secret and read it again | fixed |
| S-003 | low | correctness | partner-portal | The rotation message could stand next to another endpoint | Name the endpoint in the message | fixed |
| S-004 | low | correctness | partner-portal | A save put back fields that another client had changed | Send only the fields that differ | fixed |
| S-005 | low | tests | partner-portal | No test proved that a refused rotation keeps the secret | Add the test | fixed |
| S-006 | low | availability | partner-portal | The lock key held no partner id, so a partner that knew an endpoint id of another could delay its changes | Put the partner id in the key | fixed |

## Risk register

- The code closes R-001. R-002 to R-005 stay open with the mitigations that the register names.
- The lock covers one process. Row `0000066-hosted-on-aws` must run one portal process, or move the lock to a shared store.

## Before production

- Run one portal process only.
- Tell partners that the events of the time off never arrive.
