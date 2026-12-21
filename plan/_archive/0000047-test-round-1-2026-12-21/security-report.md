# Security Report - Test-and-fix round 1

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000047-test-round-1
**Wave:** not waved
**Version:** 0.10.0

> It is advisory. The review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low. The review found no Critical, High, or Medium finding
- **Components Reviewed:** `core-api`, `partner-portal`, `partner-receiver`, `partner-bff`, and `partner-site`, through `git diff origin/main..HEAD -- src/`
- **Review Scope:** all (code review, dependency audit, threat model, and three local probes)

Two Low and six informational findings stay open. No finding blocks the merge.

The custom JSON parser in `core-api` keeps the prototype and constructor guards. A probe sent a `__proto__` body and a `constructor.prototype` body. Both got 400, and `Object.prototype` stayed clean.

The URL check in `partner-portal` held against 27 crafted URLs. It refused a fullwidth `@`, a percent-encoded `@`, a fullwidth `/`, and a backslash. It accepts loopback and private hosts, as it did before this feature (S-002).

The probes ran through `npx tsx` against `buildApp` and `checkEndpointInput`. They started no server and read no `AWS_` value. The five new unit test files pass, with 60 tests in all.

## Verified Controls

These checks passed on reading the code or in the probes. They carry no finding.

| Area | Evidence | Result |
|------|----------|--------|
| JSON poisoning guard | `src/core-api/src/app.ts:81` takes the default parser with `'error'` for both proto and constructor. A probe got 400 for each poisoned body | sound |
| Empty and odd bodies | `app.ts:83-90`. An empty body reaches the schema check and gets 400. A whitespace body, broken JSON, and a 1.1 MB body each get 400. `charset` and upper-case content types still parse | sound |
| Body limit | `app.ts:83` uses `parseAs: 'string'`, so Fastify still applies the 1 MiB `bodyLimit` while it reads | sound |
| 413 and 415 replies | `src/core-api/src/errors.ts:70` answers a fixed message. No raw body text reaches the reply | sound |
| Id lowercasing | `src/core-api/src/ids.ts:28-38` runs in `preHandler` (`app.ts:76`), after auth and the schema check. It touches only named string fields on records. The parser guard blocks a poisoned body first | sound |
| URL text check | `src/partner-portal/src/auth-options.ts:169-175` refuses C0 controls, U+007F, a backslash, and every `\s` match, U+2028 and U+00A0 included | sound, see S-003 |
| URL scheme check | `auth-options.ts:177` and `:199-201`. `HTTPS://` passes, and `javascript://` fails. `https:///evil.com` normalises to `https://evil.com/` | sound |
| URL user part | `auth-options.ts:180-184` and `:204-206` stop the authority at `/`, `?`, or `#`. `https://evil.com#@good` passes with the `@` in the fragment. `https://user@/` fails. The parsed check at `:214` backs it up | sound |
| Stored URL | `auth-options.ts:219` returns `parsed.href`, so the portal stores the host that Svix will call | sound, see S-001 |
| svix-id order | `src/partner-receiver/src/app.ts:243-256` runs auth, then the signature, then the pattern, then the repeat check. An unsigned caller cannot reach the pattern or fill the repeat set | sound |
| svix-id reply | `partner-receiver/src/app.ts:256` sends a fixed message with the pattern only. The raw id stays out of the reply | sound |
| Read path id | `partner-receiver/src/app.ts:286` answers 404 for an id outside the pattern. The request log writes the route template, not the path (`:169-172`) | sound |
| Param length | `partner-receiver/src/app.ts:53` and `:194` set 1024. The read route needs the read token, and a 1024-character match costs little | sound |
| BFF cursor rule | `src/partner-bff/src/list-query.ts:33-44` matches `decodeCursor` at `src/partner-receiver/src/store.ts:111-122`. The pattern check runs before the decode, and the length cap is 200 | sound |
| Receiver 400 at the BFF | `src/partner-bff/src/receiver-client.ts:78` throws a 400 with no details. No receiver text reaches the reply | sound |
| Site client errors | `src/partner-site/src/app.ts:51-66` maps only framework errors with a 400 to 499 status. Any other fault still logs and gets 500 | sound, see S-008 |
| Outbox byte cap | `src/core-api/src/events/outbox.ts:142-156` closes a batch before the entry that would pass 10 entries or 262,144 bytes. A batch always holds one entry, so the loop cannot stall | sound, see S-004 and S-005 |
| Data ownership | Each change reads or writes only its own component's data. The BFF copies the receiver cursor rule and writes nothing to the receiver | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | low | validation | partner-portal | The 2048-character cap checks the raw text (`auth-options.ts:187`). The portal then stores `parsed.href` (`:219`), which can be far longer. A probe sent 2014 characters with `é` in the path, and the href held 12,014. The contract caps `url` at 2048 (`src/partner-portal/openapi.yaml:432`). So the reply breaks the contract, and the stored value grows six times | Check `parsed.href.length <= 2048` after the parse, and refuse a longer href with the same `url` detail | mitigated in P3, commit `3d3498b` |
| S-002 | low | ssrf | partner-portal | `checkUrl` refuses no loopback, private, link-local, or metadata host. The parser normalises `0x7f000001` and `2130706433` to `127.0.0.1`, and `[::ffff:127.0.0.1]` to `[::ffff:7f00:1]`. Svix then calls that host. The only guard is the Svix subnet allowlist. The gap predates this feature (REQ-404) | Refuse loopback, private, link-local, and `169.254.169.254` hosts unless `PORTAL_ALLOW_HTTP` is on. Confirm the production Svix subnet allowlist | not mitigated |
| S-003 | informational | validation | partner-portal | U+200B, U+00AD, and U+3002 pass the text check (`auth-options.ts:169-175`). The parser drops the first two and maps U+3002 to a dot. `https://goo<U+00AD>gle.com/` stores as `https://google.com/`. The stored href is the real target, so no spoof survives storage | Accept, or refuse text whose parsed host differs from the lower-cased raw host | accepted |
| S-004 | informational | dos | core-api | No guard stops a single entry over 262,144 bytes. AWS would refuse each try, and the drainer would retry it five times and then drop it (`outbox.ts:171-181`). Today the largest order event is about 120 KB, with 100 lines of 200 escaped characters, so it cannot occur | Drop an oversized entry at once with the drop log line, so it holds no batch back | not mitigated |
| S-005 | informational | dos | core-api | `takeBatch` builds and measures the entry that closes a batch, then discards it (`outbox.ts:146-148`). A retry builds each entry again. The cost is at most 11 `JSON.stringify` calls per `PutEvents` call | Accept. Check the count before `toEntry` to save one build per full batch | accepted |
| S-006 | informational | validation | partner-bff | The BFF keeps the Fastify default `maxParamLength` of 100. A stored id of 101 to 128 characters gets 414 at the BFF read route, though the receiver serves it. Real Svix ids are about 31 characters | Set `maxParamLength` above 128 in the BFF, as the receiver does | mitigated in P3, commit `c462a6a` |
| S-007 | informational | logging | partner-receiver | The receiver logs `svixId` at info on each stored delivery (`partner-receiver/src/app.ts:264`). The id is signed, matches the pattern, and holds no secret | Accept | accepted |
| S-008 | informational | logging | partner-site | The site maps every framework 4xx, 413 and 415 included, to 404 with an info line only (`partner-site/src/app.ts:63-64`). A flood of oversized bodies leaves no error-level trace. Risk R-008 names this | Accept, or log the original status at info so a flood stays visible | accepted |

## Inherited Findings

| Finding | Change in risk | Evidence |
|---------|----------------|----------|
| BFF request log writes the raw URL | Unchanged. The default Fastify request serialiser logs the path id and the query, the cursor included. Neither holds a secret, and the authorisation header stays redacted | `src/partner-bff/src/app.ts:19-27` |
| Portal accepts internal hosts | Unchanged, now listed as S-002 | `auth-options.ts:186-224` |

## Dependency Audit

`npm audit --omit=dev` at the repo root reports 0 vulnerabilities. The diff changes no `package.json` and no lock file. It adds no package.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| fastify (reused) | unchanged | none | none | none |
| svix (reused) | unchanged | none | none | none |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Prototype poisoning | `__proto__` or `constructor` in a JSON body | core-api | low | high | Default parser guards set to `error` | none |
| Raw input in a reply | Broken body, bad svix-id, bad cursor, bad URL | all five | low | medium | Each reply holds a fixed message or a field name | none |
| URL check bypass | Unicode, IDN, percent-encoding, IPv6, mixed-case scheme | partner-portal | low | medium | Text check, scheme check, user-part check, href storage | S-003 |
| Internal host as endpoint | Loopback or private address in `url` | partner-portal | low | medium | Svix subnet allowlist | S-002 |
| Oversized stored URL | Non-ASCII path that the parser percent-encodes | partner-portal | medium | low | 2048 cap on raw text | S-001 |
| Repeat set fill | Unsigned delivery with odd ids | partner-receiver | low | low | Pattern check after the signature check | none |
| Lost event | Entry over the AWS request cap | core-api | low | medium | Byte split per batch | S-004 |
| Hidden fault | Site maps a client error to 404 | partner-site | low | low | Only 4xx framework errors map | S-008 |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 lowercasing hides a client bug | accepted, no security gap | `ids.ts:28-38` |
| R-002 hook misses an id field | open, operational | `ids.ts:29-37` names five fields. No security gap |
| R-003 portal refuses an old URL | open, operational | No security gap |
| R-004 receiver refuses a real Svix id | open, operational | `partner-receiver/src/app.ts:51`. No security gap |
| R-005 split changes event order | mitigated | `outbox.ts:142-156` and the retry `unshift` keep write order |
| R-006 cursor rule drift | mitigated | `receiver-client.ts:78` maps a receiver 400 to BFF 400 |
| R-007 old test expects old value | mitigated, operational | All five new test files pass |
| R-008 site hides a real fault | mitigated | `partner-site/src/app.ts:51-66`. Residual noted in S-008 |
| R-009 detail echoes a raw value | mitigated | `partner-receiver/src/app.ts:256`, `list-query.ts:65`, `auth-options.ts:195-222` name the field only |
| R-010 port clash in system spec | open, operational | No security gap |
| A-001 AWS byte rule | open | `outbox.ts` `entrySize` follows the rule. S-004 covers an entry over the cap |
| A-002 Svix id pattern | open | No security gap |
| A-003 Fastify 413 and 415 status | confirmed | The probe got 400 for a 1.1 MB body through `errors.ts:70` |

## Recommendations

Ordered by priority:

1. Check the length of `parsed.href`, not only the raw text (S-001).
2. Refuse internal hosts in the portal outside development, or confirm the Svix subnet allowlist (S-002).
3. Drop a single entry over the AWS cap at once (S-004).
4. Raise the BFF `maxParamLength` above 128 (S-006).
