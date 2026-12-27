# Security Report - TLS on every reachable service

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000059-tls
**Wave:** not waved
**Version:** 0.17.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low after the fixes. The review found no way to serve clear text beyond loopback.
- **Components Reviewed:** all six services
- **Review Scope:** the code change of units U1 to U3, by a fresh reviewer with probes, and `npm audit`

The review found one medium, three low, and two informational findings. The agent fixed three and accepted three.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| `HOST` | 24 spellings, with short, hex, decimal, and mapped forms. Only true loopback forms started | sound |
| Outbound URLs | 18 forms with user parts, backslashes, and mapped addresses. No remote `http` host passed | sound |
| Versions | TLS 1.0 and 1.1 failed. A plain HTTP call to the TLS port got zero bytes | sound |
| Handshake limit | A silent socket and a one-byte drip both closed after 10 s | sound |
| Bad input | 400 broken handshakes left no connection and no uncaught error | sound |
| HTTP and HTTPS | 10 raw request forms got the same replies from the BFF | sound |
| Reload | A half-replaced pair kept the old certificate, and an old session ticket did not work | sound |
| Leaks | No path, key text, or `HOST` value in an error or a log line | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | data exposure | partner-portal, webhook-dispatcher | A redirect from Svix sent an event or a partner secret to a plain `http` host | Refuse redirects on Svix calls | fixed |
| S-002 | low | data exposure | webhook-dispatcher, core-api | The SQS and EventBridge URLs accepted `http` to a remote host | Use the same loopback rule | fixed |
| S-003 | low | dos | all services | A `SIGHUP` between the settings check and the listen call, or late in a stop, ended the process | Register the handler first, and keep it | fixed |
| S-004 | low | dos | all services | With `HOST=localhost`, the stop rule misses a silent socket on the second address | State it in the docs | accepted. The process still exits at once |
| S-005 | info | dos | all services | Each full handshake costs about 1 ms of CPU before a rate limit applies | None now | accepted |
| S-006 | info | config | all services | Closing the terminal no longer stops a service with TLS on | State it in the docs | accepted, in `docs/quirks.md` |

A test failed for S-001 and S-002 before each repair. A unit test shows that the S-003 handler outlives the server, and the agent read the start order in the code. A `SIGHUP` while Node still loads the service ends it, as before. No second reviewer checked the repairs.

## Risk register

- R-001 to R-005 have their mitigation in place.
- R-006 stays open as an accepted limit, and now also covers S-004.

## Before production

- Give each service a certificate from an authority that its callers trust, and send `SIGHUP` after each renewal.
- No check covered Safari, macOS, or a host with a real IPv6 `localhost`.
