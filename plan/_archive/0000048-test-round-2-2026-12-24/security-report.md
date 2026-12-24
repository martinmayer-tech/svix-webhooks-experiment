# Security Report - Test-and-fix round 2

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000048-test-round-2
**Wave:** not waved
**Version:** 0.11.0

> It is advisory. The review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** medium. The review found no Critical or High finding
- **Components Reviewed:** `core-api`, `partner-portal`, `partner-receiver`, `partner-bff`, and `webhook-dispatcher`, through `git diff origin/main..HEAD -- src/`
- **Review Scope:** all (code review, dependency audit, threat model, and four local probes)

Three Medium, four Low, and three informational findings stay open. No finding blocks the merge.

The private host check refuses every IPv4 form that the URL parser folds. A probe sent 59 hosts through `checkEndpointInput`. Hex, whole-number, octal, short, fullwidth, and ideographic-dot forms all reached `127.0.0.1` and got 400. The check misses IPv6 forms that embed an IPv4 address in a translation prefix (S-001). It also passes any DNS name (S-002).

The page number check holds for GET on all four list routes. A HEAD request skips it, so `HEAD ?limit=Infinity` serialises the whole collection (S-003).

The router error handlers in four services hold the raw path out of every reply and every log line. A probe sent 12 crafted paths to each service. Ordinary replies in the receiver, the BFF, and the portal still carry no `nosniff` (S-006).

The probes ran through `npx tsx` against `buildApp`, `checkEndpointInput`, and `isPrivateHost`. They started no server and read no `AWS_` value.

## Verified Controls

These checks passed on reading the code or in the probes. They carry no finding.

| Area | Evidence | Result |
|------|----------|--------|
| IPv4 forms | `src/partner-portal/src/auth-options.ts:222` tests `parsed.hostname`. `0x7f000001`, `2130706433`, `0177.0.0.1`, `127.1`, `0x7f.1`, `017700000001`, `0`, `127.0.0.1.`, fullwidth digits, and `127。0。0。1` each got 400 | sound |
| Localhost names | `src/partner-portal/src/private-hosts.ts:69-75` lower-cases and strips one final dot. `LOCALHOST`, `LOCALHOST.`, `foo.localhost.`, fullwidth `localhost`, and `localhost%2e` each got 400 | sound, see S-004 |
| Metadata hosts | `169.254.169.254`, `0xa9fea9fe`, `[::ffff:169.254.169.254]`, and `[fd00:ec2::254]` each got 400 | sound |
| IPv6 loopback and mapped forms | `private-hosts.ts:27-63`. `[::1]`, `[0:0:0:0:0:0:0:1]`, `[::]`, `[::127.0.0.1]`, `[::ffff:7f00:1]`, `[0:0:0:0:0:ffff:127.0.0.1]`, `[::ffff:10.0.0.1]`, `[fe80::1]`, and `[febf::1]` each got 400 | sound, see S-001 |
| Public hosts | `93.184.215.14` and `172.32.0.1` pass. `172.31.255.255` and `100.127.255.255` fail. The prefix maths at `private-hosts.ts:23-25` holds at each range edge | sound |
| Update paths | The portal has no PATCH route and no route that changes a URL. `PUT /v1/endpoints/{id}/auth` at `src/partner-portal/src/app.ts:441` reads `checkAuth` only. `POST /v1/endpoints` is the only route that runs `checkUrl` (`app.ts:425`) | sound, see S-010 |
| Page number forms | `src/core-api/src/page-numbers.ts:21-46`. `+5`, `%2B5`, `５`, `%20`, `%0a5`, `5%00`, an empty value, a bare key, `0x10`, and `9007199254740992` each got 400 on GET. `%35` decodes to `5` and passes, as it should | sound, see S-003 |
| Repeated and array keys | `page-numbers.ts:40-41` checks each value. `limit=Infinity&limit=5` got 400 with the new detail. `limit=5&limit=6` keeps its old 400. `limit[]=Infinity` is a different key and is ignored | sound |
| List route cover | `src/core-api/src/page-numbers.ts:5-10` names the four routes that `src/core-api/openapi.yaml` gives `Limit` and `Offset`. A trailing slash, an upper-case path, and a double slash reach no list route | sound, see S-003 |
| Oversized drop | `src/core-api/src/events/outbox.ts:248-258` measures the entry before the capacity check. The error line holds `eventId`, `eventType`, and `size` only. The span ends with an error | sound |
| Router error replies | Portal `app.ts:292-304`, receiver `src/partner-receiver/src/app.ts:194-201`, BFF `src/partner-bff/src/app.ts:113-125`, and dispatcher `src/webhook-dispatcher/src/app.ts:47-58`. Each reply holds a fixed message and `nosniff`. No body held the marker in 48 probes | sound |
| Router error logs | The serialisers at portal `app.ts:274-284`, receiver `app.ts:183-187`, and BFF `app.ts:44-55` write `(router error)` for a refused path. The dispatcher writes the route template only. No log line held the marker for a router error | sound, see S-009 |
| Log injection | Pino writes each field as escaped JSON. A path with `%0d%0a` and one with an escape byte stayed on one line in every service | sound |
| BFF CORS | `src/partner-bff/src/app.ts:93-99` sets `access-control-allow-origin` only on an exact origin match, with no credentials header. Router error replies now carry the same headers as other replies | sound |
| Code point counts | Portal `app.ts:219` and `auth-options.ts:241` spread the text into code points. A lone surrogate counts as one, as Ajv `maxLength` counts it. 100 lone surrogates got 201, and 101 got 400 | sound, see S-007 |
| Data ownership | Each change reads or writes only its own component's data. No component writes to data that another owns | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | ssrf | partner-portal | `isPrivateIpv6` at `private-hosts.ts:54-63` knows only `::/96`, `::ffff:0:0/96`, `fc00::/7`, and `fe80::/10`. NAT64 `[64:ff9b::7f00:1]`, 6to4 `[2002:a9fe:a9fe::]`, Teredo `[2001:0:...]`, and SIIT `[::ffff:0:7f00:1]` each passed. On a network with NAT64 or 6to4, Svix could reach an internal IPv4 host through them | Refuse `64:ff9b::/96`, `64:ff9b:1::/48`, `2002::/16`, `2001::/32`, and `::ffff:0:0:0/96`. Or extract the embedded IPv4 address and run the IPv4 test on it | mitigated in P3, commit `dce8800` |
| S-002 | medium | ssrf | partner-portal | The check reads the URL text only (`auth-options.ts:222`). `127.0.0.1.nip.io`, `metadata.google.internal`, and `instance-data` each passed. Any public wildcard DNS name defeats the literal check. Risk R-001 names this, and the Svix subnet blocklist stays the only guard | Confirm that the production Svix blocklist covers every refused range. Consider a name blocklist for known metadata names | not mitigated |
| S-003 | medium | dos | core-api | The hook at `src/core-api/src/app.ts:92` returns early for any method but GET. Fastify adds a HEAD route for each GET route. `HEAD /api/v1/categories?limit=Infinity` got 200 with a body length of 22,795 for 150 records. GET with `limit=100` gave 15,157. So HEAD reads past the 100 cap and builds the whole list | Run the check for HEAD as well, or for every method on a list route | mitigated in P3, commit `108c493` |
| S-004 | low | ssrf | partner-portal | Some ranges that are not public pass: `224.0.0.0/4`, `240.0.0.0/4`, `255.255.255.255`, `198.18.0.0/15`, `192.0.0.0/24`, `192.0.2.0/24`, `[fec0::/10]`, `[ff00::/8]`, and `[100::/64]` (`private-hosts.ts:2-10`). `localhost..` with two final dots also passes (`:74`) | Refuse every IANA special-purpose range. Strip all final dots before the name test | mitigated in P3, commit `5cfc71f` |
| S-005 | low | config | partner-portal | `PORTAL_ALLOW_HTTP` on skips the private host check for https URLs too (`auth-options.ts:222`). A deploy that opens http for any reason also opens every internal host. Risk R-003 names this | Split the switch, or log a warning at start when it is on outside a local run | not mitigated |
| S-006 | low | config | partner-receiver, partner-bff, partner-portal | Only router error and not-found replies gain `nosniff`. Ordinary receiver and BFF replies carry none (`src/partner-receiver/src/app.ts:251`, `src/partner-bff/src/app.ts:87`). The probe saw none on `/health`, a receiver 404, or a BFF 502. Portal 401, 400, and 500 JSON replies carry none either (`partner-portal/src/app.ts:333-345`) | Set `nosniff` in a root `onSend` hook in each service, as the dispatcher does at `webhook-dispatcher/src/app.ts:69-72` | mitigated in P3, commit `b4b5dfe` |
| S-007 | low | validation | partner-portal | The name and description checks accept lone surrogates and NUL (`app.ts:219`, `auth-options.ts:241`). The portal forwards them to Svix. A strict JSON reader there may refuse the call, and the partner then sees a 5xx in place of a 400 | Refuse text that is not well-formed with `String.prototype.isWellFormed`, and refuse C0 controls | not mitigated |
| S-008 | informational | logging | webhook-dispatcher | `sendRouterError` at `webhook-dispatcher/src/app.ts:47-58` runs before `tracingPlugin` hooks, so a router error starts no trace span. It maps every router error but 400 to 404 and logs nothing, so a 500-class router fault stays silent | Log the error code at error level for a status other than 400 or 414. Accept the missing span, or record one by hand | not mitigated |
| S-009 | informational | logging | partner-portal, partner-bff | For a request that is not a router error, the portal and BFF serialisers still log `request.url` with the raw path and query (`partner-portal/src/app.ts:279`, `partner-bff/src/app.ts:49`). Pino escapes it, so no injection results. The length test also hides a matched path whose encoded part passes the limit. The BFF logged `(router error)` for a 1,200-character `%61` id that reached its route | Log the route template, as the receiver does. Test the decoded part length, as the router does | not mitigated |
| S-010 | informational | ssrf | partner-portal | Endpoints stored before this release keep their URL, and nothing checks them again. A private host registered earlier still receives events | Run a one-off scan of stored endpoint URLs with `isPrivateHost` before production | not mitigated |

## Inherited Findings

| Finding | Change in risk | Evidence |
|---------|----------------|----------|
| Round 1 S-002, portal accepts internal hosts | Reduced. Literal internal hosts now fail. S-001, S-002, and S-004 cover the rest | `auth-options.ts:222` |
| Round 1 S-004, oversized outbox entry | Mitigated. The entry drops on arrival with one error line | `outbox.ts:248-258` |
| BFF request log writes the raw URL | Unchanged for ordinary requests. Router errors now log a stand-in | S-009 |

## Dependency Audit

`npm audit --omit=dev` at the repo root reports 0 vulnerabilities. The diff changes no `package.json` and no lock file. It adds no package.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| fastify (reused) | unchanged | none | none | none |
| svix (reused) | unchanged | none | none | none |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Internal host as endpoint | Literal IPv4 or IPv6 address in `url` | partner-portal | low | medium | Parser fold and range test | S-001, S-004 |
| Internal host by name | Wildcard DNS name or metadata name | partner-portal | medium | medium | Svix subnet blocklist | S-002 |
| Check turned off | `PORTAL_ALLOW_HTTP` on in a deploy | partner-portal | low | medium | Docs and risk file | S-005 |
| List amplification | HEAD with `limit=Infinity` | core-api | medium | low | API key on every route | S-003 |
| Raw path in a reply or log | Broken percent code or long path part | portal, receiver, BFF, dispatcher | low | medium | Fixed replies and a log stand-in | S-009 |
| Content sniffing | JSON reply without `nosniff` | portal, receiver, BFF | low | low | JSON content type | S-006 |
| Upstream fault from text | Lone surrogate in a name or description | partner-portal | low | low | Code point count | S-007 |
| Lost event | Entry over the AWS request cap | core-api | low | medium | Drop on arrival with a log line | none |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 DNS name passes the check | open | S-002. Names such as `127.0.0.1.nip.io` pass |
| R-002 loopback run with the switch off | open, operational | No security gap |
| R-003 deploy turns the switch on | open | S-005 |
| R-004 `limit=1e1` now gets 400 | accepted | GET probe confirmed. HEAD still accepts it (S-003) |
| R-005 event near 256 KB drops | open, operational | `outbox.ts:251-257` logs id, type, and size only |
| R-006 count drift between enqueue and batch | mitigated | Both call `entrySize` (`outbox.ts:250`) |
| R-007 router error echoes the raw path | mitigated | No reply or log line held the marker. Residual in S-009 |
| R-008 Fastify renames a router error code | mitigated | Handlers map by status 400 and 414 |
| R-009 router error answers before auth | accepted | Replies hold fixed text and no record data |
| R-010 old test expects old value | open, operational | No security gap |
| R-011 contracts gain a 400 status | accepted | ADR-0032 records it. No security gap |
| A-003 Fastify status 400 and 414 | confirmed | Probes got 400 and 404 in each envelope |
| A-004 `preValidation` sees raw text | confirmed for GET | HEAD skips the hook by its method test (S-003) |

## Recommendations

Ordered by priority:

1. Refuse NAT64, 6to4, Teredo, and SIIT prefixes, or test their embedded IPv4 address (S-001).
2. Confirm the production Svix subnet blocklist, because names pass the portal check (S-002).
3. Run the page number check for HEAD requests (S-003).
4. Refuse the remaining special-purpose ranges and strip every final dot (S-004).
5. Set `nosniff` on every reply in the receiver, the BFF, and the portal (S-006).
