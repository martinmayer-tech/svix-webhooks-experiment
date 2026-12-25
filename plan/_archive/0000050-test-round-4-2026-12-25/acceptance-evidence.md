---
title: "Acceptance Evidence - 0000050-test-round-4"
summary: "Checks, security, and execution evidence for the test round 4 PR."
---
# Acceptance Evidence - 0000050-test-round-4

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no library |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 896 passed, 0 failed |
| System tests (`npm run test:system`) | 81 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. Each service starts through `tsx` |

Self-correct cycles in P3: 1. The rework touched REQ-1401, REQ-1402, and REQ-1403 for three security findings.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-1401 core-api input and settings | `src/core-api/tests/unit/test-req-1401-core-api-input-and-settings.test.ts` | yes |
| REQ-1402 bounded Svix calls | `test-req-1402-bounded-svix-calls.test.ts` in `webhook-dispatcher` and `partner-portal` | yes |
| REQ-1403 dispatcher robustness | `src/webhook-dispatcher/tests/unit/test-req-1403-dispatcher-robustness.test.ts` | yes |
| REQ-1404 site late replies | `src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts` | yes |
| REQ-1405 raw HTTP errors | `test-req-1405-raw-http-errors.test.ts` in `partner-site`, `partner-bff`, and `partner-receiver` | yes |

## Security

- Overall risk: low before and after P3. No Critical, High, or Medium finding.
- S-001 (Low, fixed in P3): a Svix page loop never ended on a repeated iterator. It now stops on a repeat and after 1,000 pages.
- S-002 (Low, fixed in P3): the dispatcher's delete catch broke on a non-Error rejection. It now logs through `describeThrown`.
- S-003 (Info, fixed in P3): the `core-api` start line echoed a bad `HOST` value. It now names only the variable.
- S-004 (Info, accepted): Node answers a bad `Expect` and `CONNECT` before the client error handler runs. ADR-0039 records the gap.

## Execution evidence

- `core-api` refused 3 foreign or broken encodings and answered every unknown route with 404.
- `core-api` bound loopback for an empty `HOST` and refused 8 bad `PORT` values with one line.
- The dispatcher and the portal failed a hung Svix call in about 5 s.
- The site dropped late replies in Chromium, and three services answered 6 raw cases in their envelope.
- Not verifiable: none.

## Search evidence

No check reported a missing program.

## Docs edit pass

- Changed docs: ADR-0038 to ADR-0040, the living docs of 6 components, and 2 files under `docs/`. The pass checked 33 docs against the code.
- Cycles: 1, run by a fresh subagent. It corrected 3 claims and fixed 1 style break in 3 commits. `prose-check.mjs` exit 0.
