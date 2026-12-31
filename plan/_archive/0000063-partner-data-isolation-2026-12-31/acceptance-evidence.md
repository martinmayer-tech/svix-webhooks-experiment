---
title: "Acceptance Evidence - 0000063-partner-data-isolation"
summary: "Checks, security, and execution evidence for the partner data isolation PR."
---
# Acceptance Evidence - 0000063-partner-data-isolation

## Checks

| Check | Result |
|-------|--------|
| Libraries | The run adds none |
| Lint and type check | Exit 0 |
| Unit tests | 1,476 passed, 0 failed |
| System tests | 99 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Baseline | 1,426 unit and 97 system tests passed before this run |

Self-correct cycles in P3: 1. The fresh review led to eight fixes.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2201 owned records | `test-req-2201-owned-records.test.ts` | yes |
| REQ-2202 partner keys | `test-req-2202-partner-keys.test.ts`, `test-req-2202-fair-share.test.ts` | yes |
| REQ-2203 key settings | `test-req-2203-key-settings.test.ts`, `test-req-2202-partner-keys.test.ts` | yes |
| REQ-2204 owned events | `test-req-2204-owned-events.test.ts`, `test-req-2201-owned-records.test.ts` | yes |
| REQ-2205 routed dispatch | `test-req-2205-routed-dispatch.test.ts`, `req-305-system-dispatch-flow.spec.ts` | yes |
| REQ-2206 two partners | `req-2206-two-partners.spec.ts` | yes |

## Security

- Overall risk: low on one host. A fresh reviewer found three medium, five low, and one informational issue.
- Fixed: S-001 to S-008. Open: S-009, a shared limit behind a proxy, which roadmap row 25 closes.
- No second reviewer checked the fixes.

## Execution evidence

- Two partners on real Svix each got their own four events and none of the other partner.

## Not verified

- No check used macOS or AWS.
