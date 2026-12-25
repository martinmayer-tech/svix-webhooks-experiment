# Security Report - Test-and-fix round 3

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000049-test-round-3
**Wave:** not waved
**Version:** 0.12.0

> It is advisory. The review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** medium. The review found no Critical or High finding
- **Components Reviewed:** `core-api`, `partner-portal`, `partner-receiver`, and `partner-bff`, through `git diff 55d37d0~1...HEAD` on `src/**/src` and `src/**/openapi.yaml`
- **Review Scope:** all (code review, dependency audit, threat model, and nine local probes)

One Medium, six Low, and one informational finding stay open. No finding blocks the merge.

The new event time puts a delete before the last update of the same record (S-001). A consumer that sorts by `occurredAt`, as ADR-0035 advises, then keeps a deleted record.

The portal undo steps hold every Svix text and every secret out of the logs and replies. They can still leave the view and the Svix headers out of step (S-003, S-004).

The receiver secret check refuses bad base64 without an echo. It accepts a one-byte key, and a probe forged a delivery against it in 43 tries (S-007).

The probes ran through `npx tsx` against `buildApp`, `createOutbox`, `checkAuth`, and both `loadSettings` functions. Each portal probe used a fake Svix port. They started no server and read no `AWS_` value.

## Verified Controls

These checks passed on reading the code or in the probes. They carry no finding.

| Area | Evidence | Result |
|------|----------|--------|
| Event time source | The routes pass `createdAt` or `updatedAt` from the store (`src/core-api/src/routes/categories.ts:34`, `:62`). Every write schema sets `additionalProperties: false`, and Ajv keeps `removeAdditional: false`. A client cannot set either time | sound, see S-001 |
| Outbox log fields | The close line holds `dropped` only (`src/core-api/src/events/outbox.ts:296-299`). No log line held event data in the S-002 probe | sound |
| Undo log lines | `undoQuietly` at `src/partner-portal/src/app.ts:155-162` logs `operation` and `svixStatus` only. The S-004 and S-005 probes threw a Svix error with a marker. No log line or reply held the marker, the old secret, or the new secret | sound |
| Pending partner | A partner left with the hash `pending` got 401 for a well-formed token. `digestsMatch` refuses a value that is not hex (`src/partner-portal/src/tokens.ts:32-38`) | sound |
| Header name forms | `checkAuth` lower-cases an ASCII-only name (`src/partner-portal/src/auth-options.ts:103-122`). `AGE`, `X-AMZN-Trace-Id`, `SVIX-Id`, a trailing tab, a leading space, a Cyrillic `а`, a zero-width space, and NUL each got refused. 19 of 19 forms failed | sound, see S-006 |
| Secret check messages | `src/partner-receiver/src/settings.ts:59-64` drops the SDK message. Six bad secrets got refused, and no message held a letter of the body | sound |
| Timestamp forms | `src/partner-receiver/src/app.ts:297` runs after the signature. A leading space, a trailing space, `+`, `.9`, `abc`, and `e0` each got 400 with a valid signature. Arabic and fullwidth digits got 401. No reply echoed the value | sound |
| BFF user part | `src/partner-bff/src/settings.ts:37` reads the parsed URL. `u:pw@`, `u@`, `:pw@`, `%75@`, a tab inside the user part, upper-case `HTTP`, and a fullwidth `＠` each got refused. No message echoed the value | sound, see S-008 |
| BFF backslash form | `http://127.0.0.1:3300\@evil.test` sent the read token to `127.0.0.1:3300`. The client builds every call from the same parser (`src/partner-bff/src/receiver-client.ts:48-53`) | sound |
| BFF summary status | `GET /v1/summary` passes `refusedIsInvalid` false (`src/partner-bff/src/app.ts:186`). A receiver 400 then maps to an upstream error at `receiver-client.ts:80` | sound, on reading |
| Timing | The diff adds no secret compare. Receiver auth (`src/partner-receiver/src/auth.ts:20`), portal tokens (`tokens.ts:38`, `:43`), and the SDK `verify` each use `timingSafeEqual` | sound |
| Data ownership | Each change reads or writes only its own component's data | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | integrity | core-api | A delete takes `new Date()` (`routes/categories.ts:79`, `customers.ts:79`, `products.ts:78`). An update takes `laterThan` (`store.ts:54`), which can run ahead of the clock. In 50 of 50 rounds of 20 updates and a delete, the delete came up to 18 ms before the last update. A create and its delete shared one `occurredAt` in 47 of 50 runs. A consumer that sorts by `occurredAt` keeps the deleted record. Reproduce with `S-001-event-time.mts` | Give a delete `laterThan(record.updatedAt)`, read before the delete. Size S | mitigated in P3, commit `92dbbae` |
| S-002 | low | logging | core-api | `close()` counts the whole aborted batch as dropped (`outbox.ts:296`). An abort stops the wait but cannot recall a sent request. In the probe, AWS stored 4 entries, and the log reported `dropped: 4`. Their spans also end with an error. Reproduce with `S-002-close-count.mts` | Log the aborted batch as `unconfirmed` apart from the queue count. Size S | open, backlog 0000054 |
| S-003 | low | consistency | partner-portal | The auth undo restores the snapshot that the request read first (`app.ts:491`). Two changes to one endpoint can interleave. In the probe, A set bearer and B failed. The view then read `none` while Svix sent an `Authorization` header. Reproduce with `S-003-auth-race.mts` | Restore the old metadata only if Svix still holds what this request wrote. Or serialise auth changes per endpoint. Size M | open, backlog 0000054 |
| S-004 | low | consistency | partner-portal | A header call can apply at Svix and still fail on the way back (`app.ts:489`). The undo then restores the old metadata. In the probe, the view read `bearer` while Svix sent no auth header, so the receiver refuses every delivery. Reproduce with `S-004-auth-lost-reply.mts` | Retry the header PUT once before the undo, since it is idempotent. Size S | open, backlog 0000054 |
| S-005 | informational | logging | partner-portal | A failed onboarding undo leaves a pending partner in `GET /v1/partners` (`app.ts:423`). The log line names the operation and status but no partner id, so the operator cannot find it. Svix can also store the live hash and lose the reply. That partner holds a hash for a token nobody received. Reproduce with `S-005-onboard-undo.mts` | Add `partnerId` to the undo line. The id is not a secret. Size S | open, backlog 0000054 |
| S-006 | low | validation | partner-portal | The reserved list at `auth-options.ts:39-63` names hop-by-hop headers but misses `Proxy-Connection`, `Http2-Settings`, and `Max-Forwards`. `Expect`, `Range`, `Cookie`, and `Forwarded` pass too. A proxy may drop a hop-by-hop auth header, and `Expect` can draw a 417. Either way the partner's own deliveries fail. Reproduce with `S-006-header-names.mts` | Add the hop-by-hop and request-control names to the reserved set. Size S | mitigated in P3, commit `b64c125` |
| S-007 | low | config | partner-receiver | `new Webhook(signingSecret)` at `settings.ts:61` refuses only an empty key. `whsec_AA==` and `whsec_AQ==` start the receiver with a one-byte key. The probe forged a signed delivery and got 204 after 43 tries. Reproduce with `S-007-receiver-secret.mts` | Decode the body with `Buffer.from(body, 'base64')` and require at least 24 bytes. Keep the fixed message. Size S | mitigated in P3, commit `a75913b` |
| S-008 | low | data-exposure | partner-bff | `absoluteHttpUrl` at `settings.ts:29-41` accepts plain `http` for any host. `http://receiver.example.net:3300` passed, and the client sent the read token there in clear text. The behaviour predates this run | Allow `http` only for a loopback host, or behind an explicit switch. Size S | open, backlog 0000054 |

## Inherited Findings

| Finding | Change in risk | Evidence |
|---------|----------------|----------|
| Round 2 S-007, lone surrogates in portal text | Unchanged. The diff does not touch the name or description checks | `app.ts:219` |
| Round 2 S-009, raw URL in portal and BFF request logs | Unchanged | `app.ts:279` |
| `registerEndpoint` undo drops its own failure | Unchanged. The delete at `app.ts:270` catches to `false` with no log line, unlike `undoQuietly` | S-005 names the log gap for onboarding |

## Dependency Audit

`npm audit --omit=dev` at the repo root reports 0 vulnerabilities. The diff changes no `package.json` and no lock file. The receiver settings now import `svix`, which the receiver already declares.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| svix (reused) | 2.11.2 | none | none | none |
| standardwebhooks (reused, through svix) | 1.4.2 | none | none | none |
| fastify (reused) | unchanged | none | none | none |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Deleted record kept downstream | Consumer sorts by `occurredAt` | core-api consumers | high | medium | Contract notes on order | S-001 |
| Wrong drop count at shut-down | Abort after the request reached AWS | core-api | low | low | Error log line | S-002 |
| View and headers out of step | Concurrent auth changes, or a lost Svix reply | partner-portal | low | low | Undo with a log line | S-003, S-004 |
| Orphan pending partner | Token write and delete both fail | partner-portal | low | low | Hash `pending` never matches | S-005 |
| Auth header lost in transit | Hop-by-hop header name | partner-portal | low | low | Reserved list | S-006 |
| Forged delivery | Weak signing key in config | partner-receiver | low | high | Svix issues long keys | S-007 |
| Read token in clear text | `http` receiver URL to a remote host | partner-bff | low | medium | Docs default to loopback | S-008 |
| Secret echo in a start error | Bad `RECEIVER_SIGNING_SECRET` or `RECEIVER_URL` | receiver, BFF | low | high | Fixed messages | none |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 consumer trusts the old order claim | accepted | No in-repo consumer keeps state. S-001 shows sorting by `occurredAt` still fails for deletes |
| R-002 same-millisecond `occurredAt` | open | Updates stay strictly later. Deletes do not, and create and delete often tie (S-001) |
| R-003 close count counts an event twice | mitigated | `inFlightBatch` clears in `finally` (`outbox.ts:201-203`). S-002 notes an overcount of stored events |
| R-004 metadata undo also fails | open | The probe logged `setEndpointMetadata` and status 503 only. S-003 and S-004 add two more paths |
| R-005 application delete also fails | open | The pending partner stays listed and gets 401. S-005 |
| R-006 Svix refuses an unprobed name | accepted | S-006 lists names the portal still passes |
| R-007 secret check echoes the secret | mitigated | Six bad secrets, no echo |
| R-008 SDK decoder refuses a Svix secret | mitigated | The check calls the same constructor as the route (`app.ts:282`) |
| R-009 timestamp check refuses a real delivery | open | Plain and leading-zero digits got 204. A real Svix delivery runs in the end-to-end suite |
| R-010 old test expects old values | open, operational | No security gap |
| A-003 SDK throws for every unusable body | partly wrong | It throws for bad base64 and an empty key. It accepts a one-byte key (S-007) |

## Recommendations

Ordered by priority:

1. Give a delete event a time later than the record's last update (S-001).
2. Require a signing key of at least 24 bytes at receiver start (S-007).
3. Retry the header PUT before the auth undo, and guard the undo against a stale snapshot (S-004, S-003).
4. Refuse plain `http` for a remote receiver host in the BFF (S-008).
5. Add the missing hop-by-hop names to the portal reserved list (S-006).
6. Name the partner id in the onboarding undo log line (S-005).
