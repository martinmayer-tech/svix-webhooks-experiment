# Security Report - API events on Amazon EventBridge

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Version:** 0.3.0

> The review is advisory and makes no code changes.

## Summary

**Overall Risk Assessment:** low.
**Components Reviewed:** api-events and core-api.
**Review Scope:** event schemas, outbox, drainer, settings, fake EventBridge, and the Mac guide.

The review found no critical or high finding. The repo holds no AWS credential. The logs carry event ids, types, and counts only.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | availability | core-api | During a long EventBridge outage, `src/core-api/src/events/outbox.ts` drops an event after 5 tries, and a crash loses the whole outbox | Accept for a local proof (ADR-0010). Backlog 0000037 holds the durable outbox | accepted |
| S-002 | low | config | core-api | `src/core-api/src/events/settings.ts` accepts an `http:` `EVENTBRIDGE_ENDPOINT`. A real endpoint over plain HTTP would expose event bodies on the wire | Allow `http:` only for a loopback host before any shared deployment | accepted |
| S-003 | low | data-exposure | core-api | Customer events carry the fake name and email to the bus. Any rule target on the bus can read them | Accept for fake data. Before real data, scope bus access with IAM and limit targets | accepted |
| S-004 | low | config | core-api | `src/core-api/playwright.config.ts` sets `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` to `test`. They are not credentials, and the fake checks no signature | None. A comment in the config says so | mitigated |
| S-005 | low | supply-chain | core-api | `@aws-sdk/client-eventbridge` 3.1187.0 adds 24 packages. `npm audit` reports 0 vulnerabilities | Keep the exact pin, and re-run the audit each feature | mitigated |
| S-006 | informational | data-exposure | core-api | The drainer's log calls in `src/core-api/src/events/outbox.ts` carry `eventId`, `eventType`, and counts. The verification log held no customer name or email. `tests/unit/test-req-003-eventbridge-publisher.test.ts` checks it | None | mitigated |
| S-007 | informational | data-exposure | core-api | The unknown-publisher error echoes the given `EVENTS_PUBLISHER` value. The endpoint error does not echo the URL, so a URL with embedded credentials stays out of the log | None | mitigated |
| S-008 | informational | network | core-api tests | `src/core-api/tests/system/fake-eventbridge.ts` listens on `127.0.0.1` only, and only the tests start it | None | mitigated |

Injection: no query, template, or shell receives request input. Each `Detail` is `JSON.stringify` output, and the SDK signs and sends it. Path traversal: `src/api-events/src/validator.ts` reads a schema file only for a type that matches `EVENT_TYPES`, so no request value builds a path. Credentials: the SDK default credential chain reads them on the Mac only. A pattern scan of the diff found no access key and no account id.

## Risk register cross-check

| Risk | Status in code |
|------|---------------|
| R-001 events lost on exit | Partly mitigated. `close()` drains once with a 2 s limit, and the close timer now holds the process. A crash still loses the outbox (S-001) |
| R-002 fake drifts from the protocol | Open. The fake checks `X-Amz-Target` and the entry shape. The Mac check in `docs/mac-run-guide.md` closes it |
| R-003 event body in logs | Mitigated (S-006) |
| R-004 schema drift from `openapi.yaml` | Mitigated. Unit and system tests validate every emitted event |
| R-005 credential in the repo | Mitigated (S-004) |
| R-006 SDK refuses to run in CI | Mitigated. CI passes with the dummy pair and `eu-west-2` |
| R-007 hung call stalls the drainer | Mitigated. Each call has a 5 s deadline, and the outbox holds at most 10,000 events |

## Top actions before production

1. Add a durable outbox (backlog 0000037).
2. Refuse a plain HTTP endpoint outside loopback (S-002).
3. Scope bus access with IAM before real customer data flows (S-003).
