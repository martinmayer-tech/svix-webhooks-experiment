---
title: "Acceptance Evidence - 0000025-end-to-end-proof"
summary: "Checks, security, and execution evidence for the end-to-end proof PR."
---
# Acceptance Evidence - 0000025-end-to-end-proof

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no library |
| `npm audit --omit=dev` | 0 findings across 120 production dependencies. The full audit reports 0 across 303 |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 582 passed, 0 failed |
| System tests (`npm run test:system`) | 78 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. The suite starts each service through `tsx` |

Self-correct cycles in P3: 1. It touched REQ-901 for security findings S-001, S-002, S-007, S-008, and S-011.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-901 full flow | `src/end-to-end/tests/system/req-901-full-flow.spec.ts`, AC-1 to AC-3 and NFR-004 | yes |
| REQ-902 edge cases | `src/end-to-end/tests/system/req-902-edge-cases.spec.ts`, AC-1 to AC-3 | yes |
| REQ-903 flow timing | The `req-903-flow-timing` block in `req-901-full-flow.spec.ts`, AC-1 and AC-2. AC-3 by the config check and the run time | yes |
| REQ-904 Mac coverage map | `src/end-to-end/tests/unit/test-req-904-mac-coverage-map.test.ts` | yes |

## Security

- Overall risk: low after the P3 fixes. No Critical or High finding.
- S-001 (Medium, fixed in P3): child processes inherited every runner variable outside a denylist. Each child now inherits five allowlisted keys (`src/end-to-end/tests/system/support.ts`).
- S-002 (Low, fixed in P3): Chromium inherited the runner environment. It now gets the same allowlist (`src/end-to-end/playwright.config.ts`).
- S-007, S-008, and S-011 (fixed in P3):
  - Ids now go through `encodeURIComponent`.
  - A failed Svix delete fails the run.
  - A bad body no longer ends the worker.
- S-003 to S-006 (Low) and S-009 and S-010 (Info) stay open in backlog entry 0000046.

## Execution evidence

- The portal page in Chromium listed four endpoints, one per auth type.
- Each of the four BFFs listed 12 events with all 11 types. Each event id matched the id that `core-api` published.
- The site page showed `Total: 12` and 12 rows. The order detail showed the customer, the line, and the 2600 GBP total.
- A rejected write emitted no event. A deleted endpoint got no later event. A stopped receiver did not delay the others.
- Flow time p95 was 65 ms over 80 samples. Both specs ran in about 17 s.
- With `SVIX_SERVER_URL` unset, the run exited 1 and named the variable.
- With one coverage row deleted in a scratch clone, the guide check failed.
- Not verifiable: none.

## Search evidence

No check reported a missing program.

## Docs edit pass

- Changed docs: the ADR, the four living docs, `docs/mac-run-guide.md`, `src/README.md`, and the eight `src/end-to-end/docs/` files. They add 375 lines.
- Cycles: 2, run by a fresh subagent. It made 18 edits in 6 files and corrected 4 facts. `prose-check.mjs` exit 0.
