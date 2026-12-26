---
title: "Acceptance Evidence - 0000051-test-round-5"
summary: "Checks, security, and execution evidence for the test round 5 PR."
---
# Acceptance Evidence - 0000051-test-round-5

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no library |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 1233 passed, 0 failed |
| System tests (`npm run test:system`) | 81 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. Each service starts through `tsx` |

Self-correct cycles in P3: 1. The rework touched REQ-1502, REQ-1504, and REQ-1506 for five security findings.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-1501 strict ids | `test-req-1501-strict-uuid-ids.test.ts` in `core-api` and `api-events` | yes |
| REQ-1502 bounded queue and stop | `test-req-1502-bounded-queue-and-stop.test.ts` and `test-req-1502-stop-rule.test.ts` in six services | yes |
| REQ-1503 same errors everywhere | `test-req-1503-same-errors-everywhere.test.ts` in five services | yes |
| REQ-1504 settings that can work | `test-req-1504-settings-that-can-work.test.ts` in six services | yes |
| REQ-1505 portal request bodies | `src/partner-portal/tests/unit/test-req-1505-portal-request-bodies.test.ts` | yes |
| REQ-1506 portal lost replies | `src/partner-portal/tests/unit/test-req-1506-portal-lost-replies.test.ts` | yes |
| REQ-1507 site fetch limit | `src/partner-site/tests/unit/test-req-1507-site-fetch-limit.test.ts` | yes |

## Security

- Overall risk: low before and after P3. No Critical, High, or Medium finding.
- S-001 (Low, fixed in P3): a portal stop could leave the record of an open create with no log line. The stop now tries one delete or logs one line.
- S-002 (Low, fixed in P3): a reset pipelined socket made each later stop take up to 8 s. The stop rule now tracks open replies per socket.
- S-003 (Low, fixed in P3): pipelined writes during a stop lost their replies. Each now gets its reply.
- S-004 (Info, fixed in P3): a router error during a stop kept its socket open. It now closes.
- S-005 (Low, fixed in P3): some settings that worked in 0.13.0 stopped the start. They start again.
- S-006 (Info, open): the portal has no cap on open undos. Backlog 0000056 holds it.

## Execution evidence

- A queue that never answers no longer blocks polling or a stop.
- The portal left no leftover after a lost Svix reply, and a client's own retry kept its endpoint.
- The site showed its error text 10 s after a fetch with no reply.
- Not verifiable: none.

## Search evidence

No check reported a missing program.

## Docs edit pass

- Changed docs: ADR-0041 to ADR-0043, the living docs of 7 components, and the files under `docs/`.
- Cycles: 1, run by a fresh subagent in 5 commits. It corrected claims in the 3 ADRs, the portal docs, and the `quirks.md` files. `prose-check.mjs` exit 0.
