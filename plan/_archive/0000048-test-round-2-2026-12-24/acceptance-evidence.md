---
title: "Acceptance Evidence - 0000048-test-round-2"
summary: "Checks, security, and execution evidence for the test round 2 PR."
---
# Acceptance Evidence - 0000048-test-round-2

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no library |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 770 passed, 0 failed |
| System tests (`npm run test:system`) | 81 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. Each service starts through `tsx` |

Self-correct cycles in P3: 1. The rework touched REQ-1201, REQ-1203, and REQ-1204 for four security findings.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-1201 core-api page numbers | `src/core-api/tests/unit/test-req-1201-core-api-page-numbers.test.ts` | yes |
| REQ-1202 core-api oversized event | `src/core-api/tests/unit/test-req-1202-core-api-oversized-event.test.ts` | yes |
| REQ-1203 portal input limits | `src/partner-portal/tests/unit/test-req-1203-portal-input-limits.test.ts` | yes |
| REQ-1204 framework error envelopes | `test-req-1204-framework-error-envelopes.test.ts` in `partner-portal`, `partner-receiver`, `partner-bff`, and `webhook-dispatcher` | yes |

## Security

- Overall risk: medium before P3 and low after it. No Critical or High finding.
- S-001 (Medium, fixed in P3): IPv6 translation forms carried a private IPv4 address past the host check. The portal now refuses those prefixes.
- S-003 (Medium, fixed in P3): `HEAD` skipped the page number check. It now gets the same 400.
- S-004 (Low, fixed in P3): the portal now refuses the other special ranges and `localhost` names with extra final dots.
- S-006 (Low, fixed in P3): every portal, receiver, and BFF reply now carries `nosniff`.
- S-002 (Medium), S-005 and S-007 (Low), and S-008 to S-010 (Info) stay open in backlog entry 0000053.

## Execution evidence

- `core-api` refused 7 malformed page numbers with 400 that named the field.
- The portal accepted emoji up to each stated length and refused 13 internal host forms.
- The four services answered a bad URL with 400 in their own envelope and never echoed the path.
- The portal, the receiver, and the BFF answered a long path part with 404. The dispatcher answered an unknown path with 404.
- Not verifiable: none.

## Search evidence

No check reported a missing program.

## Docs edit pass

- Changed docs: ADR-0032 to ADR-0034, the living docs of 5 components, and 4 files under `docs/`. They add 439 lines across 25 docs.
- Cycles: 2, run by a fresh subagent. It made 5 edits in 5 files and corrected 1 fact in ADR-0032. `prose-check.mjs` exit 0.
