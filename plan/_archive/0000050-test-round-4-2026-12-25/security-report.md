# Security Report - Test-and-fix round 4

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000050-test-round-4
**Wave:** not waved
**Version:** 0.13.0

> It is advisory. The review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low. The review found no Critical, High, or Medium finding
- **Components Reviewed:** `core-api`, `webhook-dispatcher`, `partner-portal`, `partner-site`, `partner-bff`, and `partner-receiver`, through `git diff e7f266d~1...HEAD` on `src/**/src` and `src/**/public`
- **Review Scope:** all (code review, dependency audit, threat model, and five local probes)

Two Low and two informational findings stay open. No finding blocks the merge.

No start line, raw error reply, or log line held an API key, a token, or a payload. The core-api start line still echoes a bad `HOST` value (S-003).

The new Svix bound holds for each call. A Svix that never ends its pages still spins the dispatcher poll loop (S-001). That code predates this run.

The dispatcher delete path still reads `.message` from any rejection. A non-Error rejection there ends the whole batch (S-002).

The probes ran through `npx tsx` against each `buildApp`, `answerClientError`, `describeThrown`, `createConsumer`, both Svix adapters, and the core-api `server.ts`. A fake Svix listened on port 5270. Each service listened on port 0 on loopback. They read no `AWS_` value.

## Verified Controls

These checks passed on reading the code or in the probes. They carry no finding.

| Area | Evidence | Result |
|------|----------|--------|
| core-api hook order | The key hook (`src/core-api/src/app.ts:117`) runs before the 404 hook (`:121`). An unknown `/api/v1/` path with no key got 401. A `%61pi` path got 401 too. With a key, an unknown route and a bad body got 404 | sound |
| core-api strict UTF-8 | `decodeUtf8` at `app.ts:70` uses a fatal decoder. Overlong `C0 AF`, CESU `ED A0 80`, and a UTF-16 body each got 400. A UTF-8 BOM got 201 | sound |
| core-api charset parse | `isUtf8Charset` at `app.ts:58` refuses a second `charset=latin1` and a quoted `;`. A 16000-byte content type cost 0.67 ms a request against 0.15 ms plain. Node caps the header, so the cost stays bounded | sound |
| core-api settings | `PORT=abc` and `PORT=99999` each print one line that names the variable. A used port prints one line. No start line held the `CORE_API_KEYS` marker | sound, see S-003 |
| Raw HTTP smuggling | TE with CL, two different CL values, `chunked, identity`, an obs-fold TE, and bare LF each got the fixed 400 at all three services. `insecureHTTPParser` stays off | sound |
| Missing Host | HTTP/1.1 with no Host got the envelope 400 and Connection close. HTTP/1.0 with no Host got 200, as Node does by default. Two Host headers kept the first | sound, see Inherited |
| Turning off `requireHostHeader` | No route builds a URL from Host. The BFF and site logs hold `request.host` as JSON text. The hook only moves Node's own check into the envelope | sound |
| Client error handler | The site handler wrote nothing to a destroyed, unwritable, or reset socket. A throwing `write` or `destroy` did not escape. 2000 bad requests to each service left 0 open sockets, and `/health` still answered | sound |
| Raw error echo | No raw reply and no log line held the request line or the header bytes. The handlers log nothing, as Node does at the info level | sound |
| Pipelined error | A valid request then a malformed one on one socket got only the 400. Node's default handler gives the same reply | sound |
| Svix single try | Dispatcher and portal each made 1 try for a hung, 503, or dripping Svix. Each call failed within 5006 ms (`webhook-dispatcher/src/svix-api.ts:34`, `partner-portal/src/svix-api.ts:68`) | sound, see S-001 |
| `describeThrown` | An Error with secret fields logged only its message. `null`, a Symbol, a null-prototype object, and a revoked proxy each gave a safe string. A 500-character string came out at 200 | sound |
| Thrown values in the poll loop | Only SQS receive faults reach `consumer.ts:168`. `sendBatch` catches every Svix error, so no Svix body or payload reaches that line | sound |
| Dispatcher early 404 | A 2 MB body and a broken JSON body on `/nope` each got 404 with nosniff. `POST /health` got 404 | sound |
| Site late replies | `showError` at `partner-site/public/app.js:67` moves all three counters. Each render checks its counter. The page writes text nodes only | sound, on reading |
| Data ownership | Each change reads or writes only its own component's data | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | low | availability | webhook-dispatcher, partner-portal | `listApplicationIds` (`webhook-dispatcher/src/svix-api.ts:21-30`) and `readAll` (`partner-portal/src/svix-api.ts:31-40`) loop while Svix returns `done: false`. A fake Svix that repeats one iterator drew 13397 page calls in 3 s, and the call never ended. The poll loop stalls and memory grows. ADR-0038 bounds each call but not the page count. The code predates this run. Reproduce with `S-svix-bound.mts` | Stop when Svix repeats an iterator, and cap the page count. Size S | mitigated in P3, commits `c412b5a` and `95f1791` |
| S-002 | low | robustness | webhook-dispatcher | `deleteMessage` at `consumer.ts:104` reads `(error as Error).message`. A delete that rejects with `undefined` throws a TypeError from the catch. In the probe, `m1` logged, `m2` and `m3` got no delete, and no batch line went out. REQ-1403 hardened only the poll catch. Reproduce with `S-svix-bound.mts` | Log the delete fault through `describeThrown`. Size S | mitigated in P3, commit `a56b26f` |
| S-003 | informational | data-exposure | core-api | `failStart` at `server.ts:38` prints the listen error message. `HOST=user:pw-marker@127.0.0.1` printed `getaddrinfo ENOTFOUND user:pw-marker@127.0.0.1`. `loadServerSettings` checks no `HOST` form, so a mistaken value reaches the log. `HOST` holds no secret by design. Reproduce with `S-core-api.mts` | Accept only an IP or a host name in `HOST`, and name the variable alone. Size S | mitigated in P3, commit `5bd4fb6` |
| S-004 | informational | config | partner-site, partner-bff, partner-receiver | Node answers `Expect: bogus` with a bare 417 and no nosniff, outside `clientErrorHandler`. `CONNECT` gets a silent close. Assumption A-003 holds for parser faults only. Reproduce with `S-node-paths.mts` | Handle the `checkExpectation` event with the envelope, or record the gap in ADR-0039. Size S | accepted in P3, recorded in ADR-0039, commit `dc09729` |
## Inherited Findings

| Finding | Change in risk | Evidence |
|---------|----------------|----------|
| Backlog 0000042 S-001, no BFF Host allowlist | Unchanged. The new hook checks that Host is there, not what it says. An empty Host and `evil.test` both pass | `partner-bff/src/app.ts:164` |
| Backlog 0000042 S-007 and 0000043 S-003, any `HOST` with no warning | Unchanged. core-api now shares the same rule | `core-api/src/settings.ts:31` |
| Round 3 S-008, plain `http` receiver URL in the BFF | Unchanged | `partner-bff/src/settings.ts` |

## Dependency Audit

`npm audit --omit=dev` at the repo root reports 0 vulnerabilities. The diff changes no `package.json` and no lock file.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| svix (reused) | 2.11.2 | none | none | none |
| fastify (reused) | 5.12.8 | none | none | none |
| node | 22.23.5 | none known for the llhttp checks probed | none | none |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Route probe without a key | Unknown `/api/v1/` path with a bad body | core-api | medium | low | Key hook before the 404 hook | none |
| Foreign text in a stored record | Latin-1 or bad UTF-8 body | core-api | medium | low | Fatal decoder and charset check | none |
| Request smuggling | TE with CL, or two CL values | site, BFF, receiver | low | high | Strict llhttp parser | none |
| Raw request flood | Many malformed requests | site, BFF, receiver | medium | low | Write once, then destroy the socket | none |
| Echo of request bytes | Malformed request line or header | site, BFF, receiver | low | medium | Fixed reply text | none |
| Poll loop stall | Svix pages that never end | webhook-dispatcher, partner-portal | low | medium | 5 s bound per call | S-001 |
| Batch lost mid-way | Non-Error delete rejection | webhook-dispatcher | low | low | SQS redelivery and Svix 409 | S-002 |
| Bad value in a start line | Mistaken `HOST` | core-api | low | low | `PORT` check names the variable | S-003 |
| DNS rebinding | Hostile page with a rebound name | partner-bff | low | medium | Loopback default | Backlog 0000042 S-001 |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 a Svix fault delays one delivery | accepted | One try per call. SQS redelivers, and the idempotency key holds |
| R-002 a portal write returns 502 | accepted | The 503 probe failed after 1 try |
| R-003 `utf8` or quoted charset refused | mitigated | `charset="utf-8"` and `CHARSET = UTF8` got 201 |
| R-004 `PORT=0` or empty | mitigated | An empty value takes 3000. `PORT=abc` names the variable |
| R-005 the 404 hook skips 401 | mitigated | No key on an unknown `/api/v1/` path got 401 |
| R-006 the dispatcher 404 hook skips the span | mitigated | The hook sits in the routes scope after `tracingPlugin` (`app.ts:72`) |
| R-007 the handler throws on a broken socket | mitigated | No throw for a destroyed, unwritable, reset, or throwing socket |
| R-008 a raw reply echoes the request | mitigated | No reply or log line held the markers |
| R-009 the page harness differs from a browser | open | Not a security gap |
| R-010 an old test expects old values | open, operational | No security gap |
| A-001 one try when `numRetries` is 0 | confirmed | 1 try at 5006 ms for a hung Svix |
| A-002 SQS redelivery replaces SDK retries | confirmed | On reading |
| A-003 Node hands every malformed request to the handler | partly wrong | `Expect` and `CONNECT` bypass it (S-004) |
| A-004 no test starts core-api on `PORT` 0 | confirmed | `PORT=0` now refuses with the named message |

## Recommendations

Ordered by priority:

1. Stop the Svix page loops on a repeated iterator, and cap the page count (S-001).
2. Log the dispatcher delete fault through `describeThrown` (S-002).
3. Check the `HOST` form in core-api, and keep its value out of the start line (S-003).
4. Answer `Expect` faults in the service envelope, or record the gap in ADR-0039 (S-004).
