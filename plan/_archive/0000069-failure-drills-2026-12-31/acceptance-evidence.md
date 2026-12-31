---
title: "Acceptance Evidence - 0000069-failure-drills"
summary: "Checks, security, and execution evidence for the failure drills PR."
---
# Acceptance Evidence - 0000069-failure-drills

## Checks

| Check | Result |
|-------|--------|
| Libraries | None added |
| Lint, template lint, and type check | Exit 0 |
| Unit tests | 1,770 passed, 0 failed |
| System tests | 153 passed, 0 failed |
| Clean clone | Exit 0, at the commit before the last text edits of the guides. The hosting suite passed again after them |
| Archetype gates | This repo has none |
| Docs edit pass | 10 points. The agent applied nine, and changed the wording of one |
| Baseline | 1,745 unit and 151 system tests passed before this run |

Self-correct cycles in P3: 0. The review ran in P2, and its fixes came before the clean clone.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2901 kept events | `test-req-302-sqs-consumer.test.ts`, `req-2603-local-proof.spec.ts` | yes |
| REQ-2902 true delivery | `test-req-2902-true-delivery.test.ts`, `req-2904-failure-drills.spec.ts` | yes |
| REQ-2903 archive | `test-req-2903-archive.test.ts`, `req-2904-failure-drills.spec.ts` | yes, on stand-ins |
| REQ-2904 drill | `req-2904-failure-drills.spec.ts`, `test-req-2904-capacity.test.ts` | yes |

## Security

- Overall risk: low. No finding is open.
- The review found two high faults in the first version of the repair. Both have a fix and a test.
- No second reviewer checked the fixes.

## Execution evidence

- 65 of 65 accepted writes reached 1,000 partners in the clean clone, while each part stopped in turn.
- 1,000 partners take one product or category event every 5 seconds with the processor limit of `system.yaml`.

## Not verified

- Any run on AWS, with the archive and the replay.
