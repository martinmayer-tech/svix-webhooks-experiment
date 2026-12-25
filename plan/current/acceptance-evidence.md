---
title: "Acceptance Evidence - 0000049-test-round-3"
summary: "Checks, security, and execution evidence for the test round 3 PR."
---
# Acceptance Evidence - 0000049-test-round-3

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no library |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 834 passed, 0 failed |
| System tests (`npm run test:system`) | 81 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. Each service starts through `tsx` |

Self-correct cycles in P3: 1. The rework touched REQ-1301, REQ-1302, and REQ-1303 for three security findings.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-1301 core-api event outbox | `src/core-api/tests/unit/test-req-1301-core-api-event-outbox.test.ts` | yes |
| REQ-1302 portal and Svix in step | `src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts` | yes |
| REQ-1303 receiver input checks | `src/partner-receiver/tests/unit/test-req-1303-receiver-input-checks.test.ts` | yes |
| REQ-1304 BFF settings and summary | `src/partner-bff/tests/unit/test-req-1304-bff-settings-and-summary.test.ts` | yes |

## Security

- Overall risk: medium before P3 and low after it. No Critical or High finding.
- S-001 (Medium, fixed in P3): a delete event could carry a time before the last update. Each delete now takes a time later than the record's last write.
- S-006 (Low, fixed in P3): the portal now refuses 4 more hop-by-hop and request-control header names.
- S-007 (Low, fixed in P3): the receiver now refuses a signing key shorter than 24 bytes.
- S-002, S-003, S-004, and S-008 (Low) and S-005 (Info) stay open in backlog entry 0000054.

## Execution evidence

- `core-api` logged every dropped event on a timed-out close, and each event carried its record's write time.
- The portal refused every header name that Svix refuses, and its view stayed in step with Svix after each failed change.
- The receiver refused 3 bad secrets and 3 odd timestamps without echoing them.
- The BFF refused a receiver URL with a user part and mapped a summary 400 to 502.
- Not verifiable: none.

## Search evidence

No check reported a missing program.

## Docs edit pass

- Changed docs: ADR-0035 to ADR-0037, the living docs of 4 components, and 3 files under `docs/`. The pass checked 29 docs against the code.
- Cycles: 1, run by a fresh subagent. It corrected 4 claims and fixed 3 style breaks in 4 commits. `prose-check.mjs` exit 0.
