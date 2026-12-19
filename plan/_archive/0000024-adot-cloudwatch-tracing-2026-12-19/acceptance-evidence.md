---
title: "Acceptance Evidence - 0000024-adot-cloudwatch-tracing"
summary: "Checks, security, and execution evidence for the ADOT and CloudWatch tracing PR."
---
# Acceptance Evidence - 0000024-adot-cloudwatch-tracing

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. OpenTelemetry is not on the avoid list |
| `npm audit --omit=dev` | 0 findings across 118 production dependencies. The full audit also reports 0 |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 572 passed, 0 failed |
| System tests (`npm run test:system`) | 69 passed, 0 failed, with a real ADOT collector |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. Services start through `tsx` |

Self-correct cycles in P3: 1. It touched REQ-806 for security findings S-002 and S-003.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-801 tracing package | `test-req-801-tracing-package.test.ts` | yes |
| REQ-802 event trace | `test-req-802-event-trace.test.ts` in `core-api` and `webhook-dispatcher` | yes |
| REQ-803 partner services | `test-req-803-partner-services.test.ts` in the four partner services, `test-req-803-tracing-exports.test.ts` | yes |
| REQ-804 log correlation | `test-req-804-log-correlation.test.ts` | yes |
| REQ-805 system trace flow | `req-805-system-trace-flow.spec.ts` | yes |
| REQ-806 Mac CloudWatch check | `test-req-806-mac-cloudwatch-check.test.ts`. AC-3 has no test, because it needs a live AWS account | AC-1 and AC-2 yes. AC-3 not-verifiable |

## Security

- Overall risk: medium. No Critical or High finding.
- S-001 (Medium, open): a caller sets the sampled flag and the trace id of each server span (`src/tracing/src/plugin.ts:35-39`). Backlog entry 0000045 holds the fix.
- S-002 (Medium, fixed in P3): the Mac guide now passes keys for one profile through an env file, with no `~/.aws` mount (`docs/mac-run-guide.md:642`).
- S-003 (Low, partly fixed in P3): CI and the system spec pin the collector image by digest. The host network stays.
- S-004, S-005, and S-007 (Low) and S-008 (Info) stay open in backlog entry 0000045. S-006 joins backlog entry 0000042.

## Execution evidence

- A real ADOT collector forwarded spans from all six services to a sink.
- A product create gave one trace through `core-api`, the publish span, the dispatcher process span, and the Svix calls.
- A signed receiver delivery gave a span with `event.id` and `svix.message.id`.
- A BFF read and its receiver call shared one trace id.
- With the collector stopped, requests still answered 200 in a few milliseconds.
- With tracing off, log lines held no `trace_id`.
- A bad endpoint exited 1 and did not echo its credential.
- A scan of exported spans found no secret, token, or payload value.
- Not verifiable: REQ-806 AC-3, a trace in the CloudWatch console. It needs live AWS credentials.

## Search evidence

No check reported a missing program.

## Docs edit pass

- Changed docs: 60 files under `docs/`, `src/*/docs/`, and `src/README.md`. Their added lines exceed 30.
- Cycles: 1, run by a fresh subagent. It made 7 edits in 5 files. `prose-check.mjs` exit 0 on the changed docs.
