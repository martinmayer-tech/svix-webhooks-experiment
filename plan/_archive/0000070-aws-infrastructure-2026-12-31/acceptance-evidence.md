---
title: "Acceptance Evidence - 0000070-aws-infrastructure"
summary: "Checks, security, and execution evidence for the AWS templates PR."
---
# Acceptance Evidence - 0000070-aws-infrastructure

## Checks

| Check | Result |
|-------|--------|
| Libraries | `cfn-lint` 1.64.0 as a check tool. No image holds it |
| Lint, template lint, and type check | Exit 0 |
| Unit tests | 1,644 passed, 0 failed |
| System tests | 143 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Archetype gates | This repo has none |
| Docs edit pass | 10 files, `docs-check.mjs` and `prose-check.mjs` exit 0 |
| Baseline | 1,606 unit and 140 system tests passed before this run |

Self-correct cycles in P3: 0. The review ran in P2, and its fixes came before the final clean clone.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2601 hosted start | `test-req-2601-make-certificate.test.ts`, `test-req-2601-guard-folder.test.ts`, `req-2601-hosted-start.spec.ts` | yes |
| REQ-2602 templates | `test-req-2602-templates.test.ts`, `npm run lint:templates` | yes |
| REQ-2603 local proof | `req-2603-local-proof.spec.ts` | yes |
| REQ-2604 deploy guide | `test-req-2604-make-secrets.test.ts`, `test-req-2604-deploy-guide.test.ts`, `req-2603-local-proof.spec.ts` | yes |

## Security

- Overall risk: low for a trial with made-up data. No critical or high finding.
- The review found seven points. The agent fixed six. R-007 records a possible overlap of two `core-api` tasks.
- No second reviewer checked the fixes.

## Execution evidence

- The containers of the templates carried an event from a write to the partner site, through the balancer rules.
- A waiting retry outlasted a new hub task, and an outbox event outlasted a new API task.
- The partner steps of the guide ran as written, with a stand-in for `aws`.

## Not verified

- Any deploy to AWS. The human has the account.
- Roles, security groups, DNS, Amazon EFS, and the deploy rules of Amazon ECS.
- Any run on macOS.
