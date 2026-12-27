# Security Report - Portal endpoint safety

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Wave:** not waved
**Version:** 0.20.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low after the fixes. The review found one medium issue and no higher one.
- **Components Reviewed:** partner-portal, partner-bff, webhook-dispatcher
- **Review Scope:** the whole code change, read and probed by a fresh reviewer

No second reviewer checked the fixes. The agent that wrote them tested them.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Host lookup | A local DNS server gave private, mixed, mapped, empty, and failed answers. Each one got 400 | sound |
| Slow DNS | 600 silent lookups at once used 7 MB and ended in 3.1 s | sound |
| Token check | Empty, `pending`, and broken hashes never match | sound |
| Reissue faults | 4,096 fault orders ran. `oldTokenRevoked: true` was never wrong without a late write | sound |
| Undo cap | 700 lost creates gave 500 deletes and 200 warnings | sound |
| Page policy | Sign-in and registration work in Chromium under the policy | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | availability | partner-portal | Two staged hashes could drop the token that the operator holds | Keep more hashes | fixed, the cap is 20 |
| S-002 | low | availability | partner-portal | A write that Svix applies late can void the token of a second reissue | State the limit and the remedy | accepted, ADR-0051 states it |
| S-003 | low | availability | partner-portal | A stop after the last write loses the next token | State the limit and the remedy | accepted, ADR-0051 states it |
| S-004 | low | docs | docs | One step of the Mac guide lacked the switch for private hosts | Add it | fixed |
| S-005 | low | ssrf | partner-portal | Five special-purpose ranges passed as public. None reaches an internal host | Accept `2000::/3` only, with exceptions | fixed |
| S-006 | low | logging | all three | A request line held the `Host` header, which the caller chooses | Drop it | fixed |
| S-007 | low | docs | partner-bff | One contract line named the old log text | Correct it | fixed |
| S-008 | info | dos | partner-portal | A DNS query ran on after a refusal | Cancel it | fixed |
| S-009 | info | docs | partner-portal | A broken AAAA server blocks a good name | State it | accepted, in the quirks |
| S-010 | info | disclosure | partner-portal | Reply time can separate a dead DNS zone from a fast answer | None needed | accepted |

## Risk register

- R-001 to R-005 stay open as stated limits.

## Before production

- Leave `PORTAL_ALLOW_HTTP` and `PORTAL_ALLOW_PRIVATE_HOSTS` unset.
- Give the portal a DNS server that knows public names.
- Keep the Svix subnet blocklist at its default.
