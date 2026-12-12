# Security Report - Svix webhook dispatch from EventBridge

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Version:** 0.4.0

> The review covers the new code and configuration. It made one fix, S-001.

## Summary

**Overall Risk Assessment:** low.
**Components Reviewed:** webhook-dispatcher, its system test fake, the CI workflow, and the Compose file.
**Review Scope:** settings, the SQS consumer, the Svix sender and registry, logs, secrets, and network surface.

The review found no critical or high finding. The repo holds no Svix token, JWT secret, or AWS credential. The logs carry ids, types, message ids, and counts only.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | network | webhook-dispatcher | `src/webhook-dispatcher/deploy/compose.yaml` published Svix port 8071 on every Mac interface. Anyone on the local network could reach the Svix API, behind its JWT | Bind `127.0.0.1:8071:8071` | mitigated |
| S-002 | low | credential | webhook-dispatcher | `src/webhook-dispatcher/src/settings.ts` accepts an `http:` `SVIX_SERVER_URL`. A remote Svix over plain HTTP would expose the bearer token on the wire | Allow `http:` only for a loopback host before any shared deployment | accepted |
| S-003 | low | credential | CI | `.github/workflows/ci.yml` derives `SVIX_JWT_SECRET` from the run id, which a reader can guess. Only the job's own service container trusts it, and the container lives inside the runner for one job | None for CI. Never reuse the pattern outside an ephemeral job | accepted |
| S-004 | low | injection | webhook-dispatcher | `src/webhook-dispatcher/src/consumer.ts` parses queue bodies from SQS. The parse sits in a try block, and `validateEvent` checks `detail` against its schema before any send. Svix receives only schema-valid JSON | None | mitigated |
| S-005 | low | data-exposure | webhook-dispatcher | Customer events carry the fake name and email to every Svix application. Any partner endpoint subscribed to `customer.*` receives them | Accept for fake data. Row 5 scopes partner endpoints with event type filters | accepted |
| S-006 | low | data-exposure | webhook-dispatcher | A `poll failed` log line in `src/webhook-dispatcher/src/consumer.ts` holds the SDK error message. SQS error messages can name the queue URL, but carry no secret or payload | None | accepted |
| S-007 | low | config | webhook-dispatcher | `src/webhook-dispatcher/playwright.config.ts` sets `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` to `test`. They are not credentials, and the fake checks no signature | None. A comment in the config says so | mitigated |
| S-008 | low | supply-chain | webhook-dispatcher | `svix` 2.11.2 adds one dependency, `standardwebhooks`. `@aws-sdk/client-sqs` 3.1189.0 shares most of its tree with the EventBridge client. `npm audit` reports 0 vulnerabilities | Keep the exact pins, and re-run the audit each feature | mitigated |

## Risk register cross-check

| Risk | Status in code |
|------|----------------|
| R-001 SQS fake drift | Open. `tests/system/fake-aws.ts` checks `X-Amz-Target`, content type, and item caps. The Mac check covers the rest |
| R-002 Svix start in CI | Mitigated. CI pins `v1.105.0`, sets `WAIT_FOR`, and waits up to 120 s on the health route |
| R-003 payload in logs | Mitigated. The consumer logs no `detail` or `data`. A unit test and the P3 run found no fake name or email in the logs |
| R-004 token or secret in repo or logs | Mitigated. Settings errors name the variable only. The start error prints only the Svix URL origin. A unit test checks a token sentinel |
| R-005 partial fan-out resends | Mitigated. Svix answers a repeat `eventId` with 409, and the sender counts it as sent. The P3 run saw one message for two copies |
| R-006 poison message | Mitigated. The consumer deletes a body that fails its schema. The Mac guide sets `maxReceiveCount` 5 |
| R-007 application list growth | Mitigated for a proof. The sender keeps 8 calls in flight. A local run with 22 applications kept the p95 under 2 s |

## Top actions before production

1. Allow only `https:` for a remote `SVIX_SERVER_URL` (S-002).
2. Cache the application list, or move to Svix channels, before partner count grows (R-007).
3. Replace the fake data before real customer events reach partners (S-005).
