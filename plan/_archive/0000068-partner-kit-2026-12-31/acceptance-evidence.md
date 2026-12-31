---
title: "Acceptance Evidence - 0000068-partner-kit"
summary: "Checks, security, and execution evidence for the partner kit PR."
---
# Acceptance Evidence - 0000068-partner-kit

## Checks

| Check | Result |
|-------|--------|
| Libraries | None added |
| Lint, template lint, and type check | Exit 0 |
| Unit tests | 1,745 passed, 0 failed |
| System tests | 151 passed, 0 failed |
| Clean clone | Exit 0, at the commit before the last text edits of the page and two guides. The tests of those texts passed again after them |
| Archetype gates | This repo has none |
| Docs edit pass | 9 points, all applied. `docs-check.mjs` and `prose-check.mjs` exit 0 |
| Baseline | 1,671 unit and 144 system tests passed before this run |

Self-correct cycles in P3: 0. The review ran in P2, and its fixes came before the clean clone.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2801 developer page | `test-req-2801-developer-page.test.ts` | yes |
| REQ-2802 samples | `test-req-2802-samples.test.ts`, `test-req-2801-developer-page.test.ts` | yes |
| REQ-2803 first webhook | `req-2803-first-webhook.spec.ts`, `req-2603-local-proof.spec.ts`, a timed trial | yes |

## Security

- Overall risk: low. No finding is open.
- The review found two high faults in the samples. Both have a fix and a test.
- No second reviewer checked the fixes.

## Execution evidence

- A fresh agent with a token and the page reached a verified webhook in 43 seconds.
- Each sample ran on the oldest language version that the page names.

## Not verified

- The quick start over a real tunnel. The Mac guide holds this check.
- Any run on macOS, on Windows, or on AWS.
