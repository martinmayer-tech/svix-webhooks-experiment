---
title: "Acceptance Evidence - 0000067-operations"
summary: "Checks, security, and execution evidence for the operations PR."
---
# Acceptance Evidence - 0000067-operations

## Checks

| Check | Result |
|-------|--------|
| Libraries | None added |
| Lint, template lint, and type check | Exit 0 |
| Unit tests | 1,671 passed, 0 failed |
| System tests | 144 passed, 0 failed |
| Clean clone | Exit 0, at the commit before the last edit of the operations guide and two ADRs. The unit and system tests of `aws-hosting` passed again after it |
| Archetype gates | This repo has none |
| Docs edit pass | 12 points, all applied. `docs-check.mjs` and `prose-check.mjs` exit 0 |
| Baseline | 1,644 unit and 143 system tests passed before this run |

Self-correct cycles in P3: 0. The review ran in P2, and its fixes came before the clean clone.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2701 trace trust | `test-req-2701-trace-trust.test.ts`, `req-805-system-trace-flow.spec.ts` | yes |
| REQ-2702 alarms | `test-req-2702-alarms.test.ts`, `req-2603-local-proof.spec.ts` | yes |
| REQ-2703 redrive | `test-req-2703-operations-guide.test.ts`, `req-2603-local-proof.spec.ts` | yes |

## Security

- Overall risk: low for a trial with made-up data. No critical or high security finding.
- The review found ten points, and each one has a fix.
- No second reviewer checked the fixes.

## Execution evidence

- An event used up its 20 tries while the Svix database was away. The guide steps then delivered it once.
- The log filters counted a bus fault, a database fault, and a broken event in the real output of the containers.

## Not verified

- Any alarm, email, or graph on AWS. The human has the account.
- The AWS move command on dead letters that EventBridge wrote.
- Any run on macOS.
