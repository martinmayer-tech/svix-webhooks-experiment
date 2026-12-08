# Security Report - Categories, customers, and orders

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Version:** 0.2.0

> The review is advisory and makes no code changes.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** core-api
**Review Scope:** the new routes, stores, and contract

The review found no critical or high finding. Every new route sits behind the existing key check on the matched route. Customer data is fake, and the logs hold none of it.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | config | core-api | `src/core-api/src/app.ts` still has no rate limit. Order create now does more work per call, with up to 100 lines | Add a per-key rate limit before any public deployment. Backlog 0000029 | accepted |
| S-002 | low | data-exposure | core-api | `src/core-api/src/routes/customers.ts` returns 409 `CONFLICT` for a taken email. A key holder can test whether an email exists | Accept for fake data. Before real data, scope customers per partner | accepted |
| S-003 | low | data-exposure | core-api | The categories, customers, and orders maps grow without a cap, as products do | Cap the stores, or rate limit creates (S-001) | accepted |
| S-004 | low | input | core-api | `src/core-api/openapi.yaml` sets no `maximum` on `Money.amount`, so a price of `1e21` passes. The order total check still refuses an unsafe total (`src/core-api/src/routes/orders.ts`) | Add a `maximum`. Backlog 0000032 | accepted |
| S-005 | informational | auth | core-api | `/%61pi/v1/orders` and every new method and path with no key return 401. `src/core-api/src/auth.ts` decides on the matched route | None | mitigated |
| S-006 | informational | data-exposure | core-api | The server log of the verification run held no customer email and no key. `tests/unit/test-nfr-003-log-privacy.test.ts` checks it | None | mitigated |
| S-007 | informational | integrity | core-api | `src/core-api/src/routes/orders.ts` checks every reference, the currency, and the total before it writes. No `await` sits between a check and its write | None | mitigated |

Injection: no query, template, or shell receives request input. The validator checks every body against the contract with `additionalProperties: false`. Path traversal: no new file access. Credentials: no new credential.

## Dependency Audit

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| All installs | lockfile, unchanged | none (`npm audit`, 0 found) | none | none |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Unauthenticated read or write | Call a new route with no key or an encoded path | core-api | low | high | Key check on the matched route, tested on all 19 operations | none |
| Email enumeration | Create customers with guessed emails | core-api | low | low | Fake data only, key required | S-002 |
| Memory exhaustion | Many large orders | core-api | medium | medium | Body limit 1 MiB, 100 lines per order | No store cap (S-003) |
| Corrupt totals | A huge price or quantity | core-api | low | medium | Quantity cap 1000, safe total check | No price maximum (S-004) |

## Risk Register Cross-Reference

| Risk | State in code |
|------|---------------|
| R-001 contract drift | Mitigated. The parity test checks all 19 operations, and system tests validate bodies |
| R-002 order total overflow | Mitigated. The total check returns 422 `VALIDATION_ERROR` above `Number.MAX_SAFE_INTEGER` |
| R-003 nullable `categoryId` in the loader | Mitigated. Every schema loads at start-up, and the unlink test passes |
| R-004 customer emails in logs | Mitigated. See S-006 |
| R-005 a check and its write interleave | Mitigated. See S-007 |

## Recommendations

1. Add a per-key rate limit before any public deployment (S-001).
2. Cap the in-memory stores (S-003).
3. Scope customers per partner before any real data (S-002).
