# Security Report - Test-and-fix round 5

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000051-test-round-5
**Wave:** not waved
**Version:** 0.14.0

> It is advisory. The review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low. The review found no Critical, High, or Medium finding
- **Components Reviewed:** `core-api`, `webhook-dispatcher`, `partner-portal`, `partner-receiver`, `partner-bff`, `partner-site`, and `api-events`, through `git diff origin/main...HEAD` on `src/*/src` and `src/*/public`
- **Review Scope:** all (code review, dependency audit, threat model, and nine local probes)

P3 fixed S-001 to S-005 after this review. S-006 (Info) stays open in backlog 0000056. The text below states what the review found before those fixes.

No client held a stop past 8 s. A client that left earlier can make each later stop take the full 8 s (S-002).

A portal stop can lose the undo of a create that is still in flight, with no log line (S-001).

A stop runs pipelined writes and then drops all replies but the first (S-003).

The undo deleted no record of another request in any probe. The late raw 400 desynchronised no connection.

The probes ran through `npx tsx` against each `buildApp`, the settings loaders, the SQS adapter, and real `server.ts` starts. All listened on loopback. They read no `AWS_` value. One probe used the local Svix and deleted its one application.

Each row below says **proved** for a probe result, or **read** for a code reading.

## Verified Controls

These checks carry no finding, except where a row names one.

| Area | Evidence | Result |
|------|----------|--------|
| Stop, client hold | Proved. A body that never ends held a stop for 8003 ms. 60 pre-opened sockets, each with one request, held it for 202 ms. No case passed 8.1 s | sound, see S-002 and S-004 |
| Stop, request count | Proved. The count came back to 0 after HEAD, 5 pipelined GETs, a half header, and a half body. It did the same after `Expect`, `Upgrade`, `CONNECT`, a router error, and a bad second request | sound, see S-002 |
| Stop, accepted writes | Proved on `core-api`. A write in flight got 201. A header half-sent past 250 ms got no reply, and nothing was stored | sound, see S-003 |
| Stop, accepted webhook | Read. The receiver stores a webhook only after the full body, and replies in the same step. A cut request got no 2xx, so Svix sends it again | sound |
| Undo target | Proved. In 200 mixed creates, 100 lost their reply. The portal deleted those 100 and kept the 100 that got 201 | sound |
| Undo scope | Read. The `uid` is a server-side `randomUUID`, and no input sets it. The endpoint delete stays under the partner id from the verified token. A partner token gains no new power | sound |
| Undo secrecy | Proved. After 3000 failed creates, no log line held a `uid`, the partner token, or the endpoint URL. No reply held a `uid` | sound |
| Undo in traces | Read. The span allowlist holds no URL key, so a `uid` in a Svix path never leaves the process | sound |
| Undo clean-up | Proved. 3000 open undos held 3000 timers. After the last try, 0 were left. A stop with 500 open undos took 3 ms and logged 500 lines | sound, see S-006 |
| Undo on demand | Proved on the local Svix. A NUL or a lone surrogate gave 422, which starts no undo. No partner input in the probe made Svix answer 5xx | sound |
| Raw 400 after an early 404 | Proved in all six services. The socket got 404, then 400, then closed. A request smuggled behind the bad chunk never ran. Bare Node replies the same way | sound |
| Early 404 framing | Proved in all six services. After a 404, a declared 40-byte body that looked like a request was skipped. The real request behind it got 200 | sound |
| Shared connection | Proved. A Node keep-alive agent with one socket opened a second connection after the early 404. Each caller got its own reply | sound |
| Start errors | Proved. Seven bad starts printed one line each. Six held no marker value. The seventh was a Svix that did not answer, where the dispatcher names the URL origin on purpose | sound |
| SQS receive limit | Proved. A receive whose body stalled failed after 5 s. The fake SQS returned both messages after their visibility time, and the consumer handled them | sound |
| SQS stop | Proved. 150 stops at random times lost no message and raised no unhandled rejection | sound |
| SQS delete limit | Proved. A delete with no reply failed after 5006 ms with one line | sound |
| SQS repeat send | Read. A message that returns carries the same event id as its Svix `eventId` and idempotency key. Svix answers 409, so no partner gets it twice | sound |
| Site fetch limit | Proved by the 22 tests of REQ-1507. Read: the timer covers the body and always clears | sound |
| Site overtaken failure | Read. A late summary or detail failure changes nothing once a newer list request starts. The page can keep an older summary on show, as REQ-1507 states | sound |
| Site config retry | Read. One load runs at a time, and the listeners attach once. The page still writes text nodes only | sound |
| Strict UUID | Read. Both patterns are anchored, have no nested repeat, and refuse a prefix | sound |
| Data ownership | Read. Each change reads or writes only its own component's data | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | low | data integrity | partner-portal | Proved. `undos.stop()` (`undo.ts`) knows only undos that have started. A client that leaves mid-create frees the stop, and the process exits before the create fails. The real portal exited 8 ms after `SIGTERM`, with the record left in Svix, no delete, and no log line. A slow token check plus a hung create passes 8 s and ends the same way. A leftover endpoint with no auth is live. ADR-0042 promises one line for each open undo. Reproduce with `S-undo-stop.mts` and `S-undo.mts` | Register each create with the runner before the portal sends it. On a stop, log `create unconfirmed` for each create with no answer. Size S | mitigated in P3, commit `6d02ed4` |
| S-002 | low | availability | all six services | Proved. `addStopRule` lowers its count on the response `close` event. Node never emits it for a pipelined response that has not reached the socket. One client sent 50 pipelined `GET /health` calls and reset. Each later stop then took 8 s instead of 250 ms if any silent socket was open. In the portal, 3 pipelined slow calls did the same. No token is needed, and the count never recovers. Reproduce with `S-stop-leak.mts` | Lower the count once on the response `close` or the socket `close`, whichever comes first. Size S, one edit in six copies | mitigated in P3, commit `5e27c15` |
| S-003 | low | data integrity | core-api, partner-receiver | Proved on `core-api`, read in the receiver, which has the same rule. During a stop, 3 pipelined `POST` calls on one open socket all ran. The first reply carried `Connection: close`, so the other two never left. `core-api` stored all three. A client that retries can then make a second record. The Fastify default, as in 0.13.0, sent 503 and ran none. Few clients pipeline writes. Reproduce with `S-stop-hold.mts` and `S-pipeline.mts` | Send `Connection: close` only on the last open request of a socket, or record the case in ADR-0041. Size S for the code, XS for the ADR | mitigated in P3 in the code, commit `5e27c15` |
| S-004 | informational | availability | all six services | Proved in the receiver, read in the rest. Fastify skips `onSend` for a router error, so its reply carries no `Connection: close`. One socket that sent `GET /%zz` every 100 ms held a stop for 8 s and got 79 replies. The 8 s limit still holds. Reproduce with `S-stop-leak.mts` | Set the header in the `request` listener of the stop rule. Size XS, with S-002 | mitigated in P3, commit `5e27c15` |
| S-005 | low | config | partner-portal, webhook-dispatcher, partner-bff, partner-receiver, partner-site | Proved. Some values worked in 0.13.0 and now stop the start. `SVIX_AUTH_TOKEN` and the BFF `RECEIVER_READ_TOKEN` worked with a final space or line break, because `fetch` trims it. `SVIX_SERVER_URL` worked with a leading space, and in the portal with a space in its path. `HOST=my_host` listened when the hosts file held it. The contracts state each new rule, but ADR-0043 says that such values can never work. R-007 covers the stop in general only. Reproduce with `S-settings.mts` | Name these cases in ADR-0043 and the changelog. No code change is needed. Size XS | mitigated in P3 in the code: such values start again |
| S-006 | informational | availability | partner-portal | Proved. Nothing caps the open undos. 3000 failed creates held 3000 timers and about 20 MB of heap. The four tries sent 12000 deletes. Each undo ends about 15 s after its failure, or 20 s with slow tries. The growth needs a valid token and a Svix that answers reads but fails creates. Reproduce with `S-undo.mts` | Cap the open undos, and log the unconfirmed line at once above the cap. Take it with the portal rate limit of backlog 0000040. Size S | deferred to backlog 0000056 |

The scripts sit in `/tmp/claude-0/s/221906625760/scratchpad/round5/`.

## Inherited Findings

| Finding | Change in risk | Evidence |
|---------|----------------|----------|
| Backlog 0000054 S-003, two auth changes at once | Slightly wider. A metadata write with no answer now also restores the old metadata. Proved: change A got 502, change B got 200, and the portal then showed `none` while Svix sent the key of B | `partner-portal/src/app.ts`, `PUT /v1/endpoints/:endpointId/auth` |
| Backlog 0000054 S-004, a header write whose reply is lost | Unchanged. ADR-0042 states it | `docs/adr/0042-portal-undo-after-a-lost-create-reply.md` |
| Backlog 0000054 S-005, onboarding undo line with no partner id | Unchanged. The new undo lines for an application hold no id either, by design | `partner-portal/src/undo.ts` |
| Backlog 0000040 S-002, no rate limit in the portal | Slightly wider through S-006 | `partner-portal/src/app.ts` |
| Backlog 0000042 S-001, no BFF Host allowlist | Unchanged | `partner-bff/src/app.ts` |
| Backlog 0000040 S-001, 0000042 S-007, and 0000043 S-003, any `HOST` with no warning | Unchanged. The new check tests the form, not the reach | each `settings.ts` |
| Backlog 0000054 S-008, plain `http` receiver URL in the BFF | Unchanged | `partner-bff/src/settings.ts` |

## Dependency Audit

The registry answered. `npm audit` and `npm audit --omit=dev` at the repo root each report 0 vulnerabilities. No dependency changed: the diff touches no `package.json` and no lock file.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| svix (reused) | 2.11.2 | none | none | none |
| fastify (reused) | 5.12.8 | none | none | none |
| @aws-sdk/client-sqs (reused) | 3.1189.0 | none | none | none |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| A client holds a stop | Endless body, silent socket, or steady requests | all six | medium | low | 250 ms quiet rule and 8 s limit | S-002, S-004 |
| A stop loses an accepted write | Request in flight at `SIGTERM` | core-api, partner-receiver | low | low | The open request gets its reply | S-003 |
| A leftover live endpoint | Lost Svix reply near a stop | partner-portal | low | medium | Undo by `uid`, and a warning line | S-001 |
| Undo deletes a foreign record | Guessed or reused `uid` | partner-portal | low | high | 122 random bits, set by the server for each create | none |
| Response queue poisoning | Bad chunk after an early 404 | all six | low | high | One 400, then the socket closes | none |
| Request smuggling behind a 404 | Body that looks like a request | all six | low | high | Node skips the declared body | none |
| Undo storm | Many creates in a Svix fault | partner-portal | low | medium | Four tries, about 15 s | S-006 |
| Secret in a start line | Mistaken setting | all six | low | high | Fixed texts that name the variable | none |
| Message lost on an abort | Stop or timeout during a receive | webhook-dispatcher | low | medium | SQS returns the message | none |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 receive limit against the long poll | mitigated | Read. The limit is the poll time plus 5 s |
| R-002 the undo deletes another endpoint | mitigated | Proved. The 200 mixed creates kept each record that got 201 |
| R-003 a create applied after the last try | accepted | One warning. S-001 is the case with no warning |
| R-004 a socket closes before its reply | partly mitigated | Proved for one request on a socket. S-003 covers pipelined ones |
| R-005 a slow batch holds a stop | accepted | Proved. One hung delete took 5006 ms |
| R-006 an aborted receive uses a try | accepted | Read. Only a stop or a hung call aborts one |
| R-007 a running set-up holds a refused value | open | Proved. S-005 lists the values |
| R-008 a secret in an error, line, or raw reply | mitigated | Proved with marker values, see Start errors and Undo secrecy |
| R-009 the BFF early 404 skips a hook | not probed | The unit tests own it |
| R-010 a long outage adds delete calls | accepted | Proved. Four deletes for each create |
| R-011 and R-012 build order and old tests | not a security matter | None |
| R-013 `HOST=localhost` binds two addresses | accepted | Read. ADR-0041 states it |
| A-001 a delete takes a `uid` | not probed again | ADR-0042 records the test |
| A-002 an abort ends the SDK call | confirmed | Proved for a stalled receive and a stalled delete |
| A-003 no spec counts on an open socket | not probed | Not a security matter |

## Recommendations

Ordered by priority. Items 1 to 3 suit P3.

1. Correct the request count on a dropped pipeline, and set `Connection: close` for router errors (S-002, S-004).
2. Register each portal create with the undo runner before the portal sends it (S-001).
3. Name the once-valid settings in ADR-0043 and the changelog (S-005).
4. Keep the socket open until each pipelined reply has left, or record the case in ADR-0041 (S-003).
5. Cap the open undos together with the portal rate limit (S-006).
