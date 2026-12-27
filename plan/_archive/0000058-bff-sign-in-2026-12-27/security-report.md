# Security Report - BFF sign-in and host allowlist

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000058-bff-sign-in
**Wave:** not waved
**Version:** 0.16.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low after the fixes. The review found no way to read partner data without the token.
- **Components Reviewed:** `partner-bff` and `partner-site`. The fix for S-001 also changed `core-api`, `partner-portal`, and `partner-receiver`
- **Review Scope:** the change against `origin/main`, by a fresh reviewer with probes and real Chromium, and `npm audit`

The review found one medium and four low findings. The agent fixed four and accepted S-002.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Reads with no token | 27 path forms with 5 methods over a raw socket returned no data and made no receiver call | sound |
| Token check | The compare takes constant time. No gap sits between the check and the count | sound |
| Host names | Empty, short, hex, decimal, mapped, and `0.0.0.0` forms all got 421. A forged `X-Forwarded-Host` changed nothing | sound |
| CORS | A look-alike origin and `null` got 404 with no permission | sound |
| Logs | No token, header value, or partner data at trace level | sound |
| Page races | Late data, a late 401, and a late detail from one token never showed after a second sign-in | sound |
| Token destination | Only the BFF got the token. A BFF redirect to another origin sent nothing there | sound |
| Markup | HTML in every shown field appeared as text and did not run | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | dos | partner-bff, and three more services | A request with no credential counted as a failure. A web page on any site could send 20 and lock the user out | Count a sent credential only | fixed in four services |
| S-002 | low | dos | partner-bff | The same page can send 600 requests a minute and use up the request limit | Refuse a cross-site request by `Sec-Fetch-Site` | accepted, in backlog 0000042 |
| S-003 | low | config | partner-bff | A preflight met the request limit, so the page showed the wrong message | Answer the preflight first | fixed |
| S-004 | low | data exposure | partner-site | The type filter stayed after a sign-out | Reset it | fixed |
| S-005 | low | config | partner-bff | `Host: localhost` followed by a second `Host` got 200 | Answer 400 to a repeated `Host` | fixed |

The agent repaired each fixed finding after a test failed for it.

## Risk register

- R-001 to R-005 stay open as accepted limits, each with its mitigation in place.
- A-002 closes with roadmap row 0000059, which adds TLS.

## Before production

- Keep the BFF and the site on loopback until row 0000059 adds TLS.
- No check covered Safari, Firefox, or the browser's back-forward cache with a signed-in page.
