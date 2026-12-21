---
title: "Acceptance Evidence - 0000047-test-round-1"
summary: "Checks, security, and execution evidence for the test round 1 PR."
---
# Acceptance Evidence - 0000047-test-round-1

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no library |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 649 passed, 0 failed |
| System tests (`npm run test:system`) | 81 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. Each service starts through `tsx` |

Self-correct cycles in P3: 2. The rework touched REQ-1101, REQ-1103, REQ-1104, and REQ-1105. A second pass fixed a clock race in the REQ-506 test helper.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-1101 core-api request edges | `src/core-api/tests/unit/test-req-1101-core-api-request-edges.test.ts`, `src/core-api/tests/system/req-1101-core-api-request-edges.spec.ts` | yes |
| REQ-1102 core-api outbox size | `src/core-api/tests/unit/test-req-1102-core-api-outbox-size.test.ts` | yes |
| REQ-1103 portal URL check | `src/partner-portal/tests/unit/test-req-1103-portal-url-check.test.ts` | yes |
| REQ-1104 receiver and BFF ids | `src/partner-receiver/tests/unit/test-req-1104-receiver-bff-ids.test.ts`, `src/partner-bff/tests/unit/test-req-1104-receiver-bff-ids.test.ts` | yes |
| REQ-1105 site client errors | `src/partner-site/tests/unit/test-req-1105-site-client-errors.test.ts` | yes |

## Security

- Overall risk: low. No Critical, High, or Medium finding.
- S-001 (Low, fixed in P3): the portal checked the 2048-character cap on the raw text only. It now checks the stored `href` too.
- S-006 (Info, fixed in P3): the BFF answered 414 for an id of 101 to 128 characters. Its `maxParamLength` is now 1024.
- S-002 (Low) and S-004 (Info) stay open in backlog entry 0000052. The review accepts S-003, S-005, S-007, and S-008 (Info).

## Execution evidence

- An uppercase id found its record. Numbers above the safe limit and unreadable bodies returned 400 `VALIDATION_ERROR`.
- An empty JSON `DELETE` body returned 204.
- Ten 100-line orders published through 2 `PutEvents` calls, each under 262,144 bytes, with no event dropped.
- The portal refused all five malformed URLs from the probe and stored a Unicode host in its normalised form.
- The receiver refused 4 off-pattern ids with 400. The BFF answered 400 for 3 malformed cursors.
- The site answered 404 for malformed JSON bodies and for a broken percent code.
- Not verifiable: none.

## Search evidence

No check reported a missing program.

## Docs edit pass

- Changed docs: ADR-0030, ADR-0031, the living docs of 5 components, `docs/architecture-overview.md`, `docs/api-index.md`, and `docs/component-registry.md`. They add 317 lines.
- Cycles: 2, run by a fresh subagent. It made 4 edits in 3 files and found no wrong fact. `prose-check.mjs` exit 0.
