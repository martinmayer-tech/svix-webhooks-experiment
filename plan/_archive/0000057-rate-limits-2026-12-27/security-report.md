# Security Report - Rate limits on the public APIs

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000057-rate-limits
**Wave:** not waved
**Version:** 0.15.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low. The review found no critical, high, or medium finding.
- **Components Reviewed:** `core-api`, `partner-portal`, `partner-bff`, and `partner-receiver`
- **Review Scope:** the change against `origin/main`, by a fresh reviewer with probes, and `npm audit`

P3 fixed S-001. S-002 and S-003 stay as accepted limits.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Paths and methods | HEAD, OPTIONS, TRACE, unknown routes, `/health/`, and `//health` all got 429 past the limit. Only `/health` skips it | sound |
| Headers | A forged `X-Forwarded-For` or `Forwarded` changed no count | sound |
| Addresses | Mapped, zoned, compressed, and IPv4-tail forms all gave the right caller | sound |
| Window arithmetic | 300,000 random operations against a model gave 0 mismatches. No wait passed 60 s | sound |
| Failed auth limit | A blocked address got 429 even with the right credential, in all three services that judge one | sound |
| Dropped connections | 60 fake portal tokens with dropped connections still counted. Svix saw 22 reads | sound |
| Contracts | Each operation that can send 429 lists it, and no other does | sound |
| Secrets | No key reached a log line. The limiter holds a digest of each API key | sound |
| Router errors | A broken percent code gets 400 with no count. No credential check runs there | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | low | config | partner-bff | The 429 had no `Access-Control-Expose-Headers`, so a page script could not read `Retry-After` (`src/app.ts`) | Expose the header to the allowed origin | mitigated in P3 |
| S-002 | info | dos | all four | At 10,000 callers, a new one pushes out the oldest, blocked or not (`src/rate-limit.ts`). One IPv6 /48 could do this | Accept. Each address already has its own 20 guesses. ADR-0045 records it | accepted |
| S-003 | info | dos | all four | With the store full, each new caller costs about 15 microseconds, against 1.4 below the cap | Accept. One request costs more than that in any case | accepted |

## Risk register

- R-001, R-002, R-005, and R-006 stay open as accepted limits.
- R-003 came true twice in the system tests. The test configs now raise both limits.
- R-004: a unit test compares the four copies.

## Before production

- Set a trusted address header before a proxy goes in front of any service. Without it, one attacker can lock out every partner.
