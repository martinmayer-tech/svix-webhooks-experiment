# Security Report - Partner receiver and BFF

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Wave:** not waved
**Version:** 0.6.0

> It is advisory - the review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** medium
- **Components Reviewed:** partner-receiver, partner-bff, and the "Partner receiver and BFF check" section of `docs/mac-run-guide.md`
- **Review Scope:** all (code review, dependency audit, threat model, run guide review)

The review found no Critical or High finding. Two Medium findings stay open. Both suit a local proof but need action before production.

The deployment model sets the severity. Each partner runs one receiver (ADR-0020). The BFF binds to loopback with no sign-in (ADR-0023).

## Verified Controls

These checks passed on reading the code. They carry no finding.

| Area | Evidence | Result |
|------|----------|--------|
| Delivery auth compare | `partner-receiver/src/auth.ts:14-21` hashes both sides to SHA-256 before `timingSafeEqual`. Lengths always match, so no length leaks | sound |
| Basic auth compare | `partner-receiver/src/auth.ts:48-54` runs both the user name and the password compare. A wrong user name does not skip the password check | sound |
| Read token compare | `partner-receiver/src/auth.ts:71-73` uses the same digest compare. `partner-receiver/src/settings.ts:64-67` refuses a read token under 32 characters | sound |
| Header patterns | `partner-receiver/src/auth.ts:6-7` uses disjoint character classes, so the patterns carry no backtracking risk. A repeated header gives `undefined` (`auth.ts:29-32`) | sound |
| Check order | `partner-receiver/src/app.ts:235-253` runs the auth header, the signature, the repeat id, and the schema in the ADR-0022 order. A repeat id never answers before the signature passes | sound |
| Fixed refusal | `partner-receiver/src/app.ts:66-67` sends one 401 body for every auth or signature failure. The SDK error text never reaches the reply (`app.ts:243-245`) | sound |
| Raw body bytes | `partner-receiver/src/app.ts:193-196` removes the default parsers and keeps the body as a string, so `Webhook.verify` reads the bytes Svix signed | sound |
| Body limit | `partner-receiver/src/app.ts:45` and `:189` cap the body at 256 KiB while Fastify reads it, before any check runs. The handler maps the 413 to a fixed body (`app.ts:203-205`) | sound |
| Timestamp window | The SDK refuses a `svix-timestamp` more than 5 minutes off. Tests prove 6 minutes old and 6 minutes ahead both get 401 (`tests/unit/test-req-502-verified-receipt.test.ts:411`, `:439`) | sound |
| List query parsing | `partner-receiver/src/app.ts:89-123` accepts `limit` from 1 to 100 as digits only and `eventType` from a fixed allowlist. A repeated name arrives as an array and fails the string check | sound |
| Cursor decoding | `partner-receiver/src/app.ts:102-106` caps the cursor at 200 characters. `src/store.ts:103-122` checks the base64url alphabet, parses JSON in a `try`, and accepts only a safe integer from 1 | sound |
| Redact path build | `partner-receiver/src/app.ts:174` builds a redact path from `RECEIVER_API_KEY_HEADER`. `src/settings.ts:22` and `:70-72` limit that name to letters, digits, and hyphens, so a quote cannot break the path | sound |
| Receiver logs | `partner-receiver/src/app.ts:164-167` logs the method and the route only. No query string, header, or body reaches a log. `app.ts:252` logs the `svix-id` and the event type, as the design allows | sound |
| Settings errors | `partner-receiver/src/settings.ts:30-37` and `partner-bff/src/settings.ts:19-39` name the variable and never echo a value | sound |
| BFF query forwarding | `partner-bff/src/list-query.ts:63-80` checks each name, refuses a repeat, and rebuilds the query through `URLSearchParams`. No raw query text reaches the receiver | sound |
| BFF path parameter | `partner-bff/src/app.ts:18` and `:97` allow 1 to 128 letters, digits, `_`, and `-` before the receiver call. A dot, slash, `?`, or `#` cannot reach `receiver-client.ts:83`, so no path traversal reaches the receiver | sound |
| BFF upstream errors | `partner-bff/src/errors.ts:20-30` sends one fixed 502 message. The log holds the operation and a fixed reason only (`app.ts:37-39`). No receiver URL or receiver text leaves the BFF | sound |
| BFF timeout | `partner-bff/src/receiver-client.ts:17` and `:53` cap each call at 2 s. `:35-40` holds the body read to the same cap | sound |
| BFF reply checks | `partner-bff/src/webhook-view.ts:42-92` checks every receiver reply against the contract. A reply outside it becomes a 502 | sound |
| BFF CORS | `partner-bff/src/app.ts:57-66` sends `Access-Control-Allow-Origin` only for an exact match on one origin. It never reflects another origin and sends no credentials header. `src/settings.ts:42-53` refuses a path or the `null` origin | sound |
| Path traversal | Neither service has a static file plugin. Each reads `openapi.yaml` once at start from a fixed URL (`partner-receiver/src/app.ts:50`, `partner-bff/src/app.ts:20`) | not applicable |
| Store keys | `partner-receiver/src/store.ts:40-41` uses `Map` for events and counts. Counts only hold allowlisted event types, so `Object.fromEntries` at `:65` cannot set `__proto__` | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | data-exposure | partner-bff | The BFF has no sign-in and does not check the `Host` header (`src/app.ts:77-110`). A hostile web page can use DNS rebinding to read `/v1/webhooks` from a browser on the same machine. The loopback bind (`src/settings.ts:80`) does not stop this. Newer browsers add local network checks, but not every browser does. The events hold customer names and emails | Refuse any request whose `Host` is not `127.0.0.1`, `localhost`, or `[::1]` with the BFF port. Add the check in an `onRequest` hook. Row 0000041 sign-in also closes it | not mitigated |
| S-002 | medium | config | partner-receiver | The receiver serves plain HTTP (`src/server.ts:32`). The Mac guide binds it to every interface (`docs/mac-run-guide.md:457-461`). The delivery token, the signed bodies, and the read token cross in clear text on any non-local hop. In the Mac check, Svix reaches it through the Docker bridge, so no LAN hop carries a secret | Put a TLS terminator in front before any non-local use. In the guide, bind to the Docker host address, or confirm that loopback works with Docker Desktop | not mitigated |
| S-003 | low | data-exposure | run guide | The guide has the human type the operator token and the Svix token as literal values (`docs/mac-run-guide.md:428-429`). It does the same with the database password and the JWT secret (`:404-405`). The shell saves each value to its history file. This contradicts the claim at `:388` that no step writes a secret to a file | Read each value with `read -rs`, or run the steps in one terminal. Reword the claim at `:388` to match | not mitigated |
| S-004 | low | denial-of-service | partner-receiver | Memory grows to the cap times the body limit. At the top cap of 100000 (`src/settings.ts:79`) and 256 KiB each (`src/app.ts:45`), that reaches about 25 GiB. Each read copies the whole store (`src/store.ts:73`). Only signed deliveries enter the store, so an outsider cannot fill it | Lower the top of `RECEIVER_MAX_EVENTS`, or add a byte budget. Walk the map from the cursor in place of the copy | mitigated, see R-004 |
| S-005 | low | auth | partner-receiver | No rate limit covers `/webhooks` or the read routes (`src/app.ts:235`, `:263`). With `RECEIVER_AUTH_TYPE=none`, any caller makes the receiver run an HMAC over up to 256 KiB (`src/auth.ts:59-60`, `src/app.ts:242`). Guessing a token of 32 or more random characters is not feasible | Add per-address rate limiting, for example `@fastify/rate-limit`, before production. Prefer an auth type other than `none` | not mitigated |
| S-006 | low | injection | partner-receiver | A replay of a captured signed delivery lands again after its `svix-id` leaves the store (`src/store.ts:84-90`, `src/app.ts:248`). The 5-minute timestamp window bounds the replay. It needs a captured delivery and a full store turnover inside that window | Accept for the proof. Keep a separate recent-id set for 5 minutes if production needs exact once | accepted, see R-008 |
| S-007 | low | config | partner-bff | `HOST` can bind the BFF to any address with no warning (`src/settings.ts:80`). With no sign-in, that serves every event to the network. ADR-0023 records the risk | Refuse a non-loopback `HOST` at start until row 0000041 adds sign-in, or log a warning | not mitigated |
| S-008 | low | config | partner-bff | `RECEIVER_URL` accepts `http:` for any host (`src/settings.ts:28-39`). The BFF then sends the read token in clear text to a remote receiver (`src/receiver-client.ts:57`). The fetch call also follows redirects (`:56`). Node 22 drops `Authorization` on a cross-origin redirect. Only the operator sets the URL, so no caller can steer it. No server-side request forgery path exists | Require `https:` for a non-loopback receiver. Set `redirect: 'error'` on the fetch call | not mitigated |
| S-009 | informational | data-exposure | partner-bff | Each view returns the event `data` unchanged (`src/webhook-view.ts:107-108`). The design rates the payload internal and the values are fake | Review the fields before row 0000041 shows real data | accepted |
| S-010 | informational | config | run guide | The guide exports every secret in one shell (`docs/mac-run-guide.md:444-461`). The BFF starts in that shell (`:467`) and inherits the signing secret and the delivery token. It never reads them | Pass the receiver secrets on the receiver command line only, as the guide does for `HOST` | not mitigated |
| S-011 | informational | dependency | both | Each `start` script runs `tsx` (`partner-receiver/package.json:7`, `partner-bff/package.json:7`). `tsx` is a root dev dependency (`package.json:22`). The `--omit=dev` audit skips it, and a production install cannot start either service. The full audit also reports 0 | Build to JavaScript and run it with `node` before production | not mitigated |
| S-012 | informational | auth | partner-receiver | Settings accept a read token equal to the delivery token, the API key, or the Basic password (`src/settings.ts:64-91`). A holder of the delivery value could then read the events. The guide makes two separate random values (`docs/mac-run-guide.md:444`, `:453`) | Refuse a read token that equals a delivery value at start | not mitigated |

## Dependency Audit

`npm audit --omit=dev --workspace @svix-webhooks-experiment/partner-receiver --workspace @svix-webhooks-experiment/partner-bff` reports 0 vulnerabilities: 0 critical, 0 high, 0 moderate, 0 low, and 0 info. It counts 91 production dependencies. The same audit with dev dependencies also reports 0.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| fastify | 5.12.8 (exact pin) | none | none | accept-risk |
| svix | 2.11.2 (exact pin, receiver only) | none | none | accept-risk |
| @svix-webhooks-experiment/api-events | 0.1.0 (workspace) | none | none | accept-risk |
| yaml | 2.9.1 (dev dependency) | none | none | accept-risk |
| tsx | 4.23.15 (root dev dependency, used at run time) | none | none | replace with a build step (S-011) |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Forged delivery | A caller posts a crafted body to `/webhooks` | partner-receiver | low | high | Auth header, then HMAC signature, then 5-minute window | No rate limit (S-005) |
| Delivery replay | A captured signed delivery comes back | partner-receiver | low | low | Repeat `svix-id` check and 5-minute window | Repeat set ends at eviction (S-006) |
| Event read without the token | A caller lists `/v1/events` on the receiver | partner-receiver | low | medium | Read token of 32 or more characters, constant-time compare | Read token may equal a delivery value (S-012) |
| Event read through the BFF | A browser page uses DNS rebinding against port 3400 | partner-bff | medium | medium | Loopback bind and one CORS origin | No `Host` check (S-001) |
| BFF exposed on the network | An operator sets `HOST=0.0.0.0` | partner-bff | low | medium | Loopback default (ADR-0023) | No start guard (S-007) |
| Secret in a log or reply | Error paths, upstream errors, request logs | both | low | high | Fixed error bodies, route-only request log, redaction | none |
| Secret in transit | Sniffing plain HTTP on a non-local hop | both | low | high | Loopback default for the BFF | No TLS on the receiver or `RECEIVER_URL` (S-002, S-008) |
| Secret on disk | Shell history after the Mac check | run guide | medium | low | Local tokens only, `unset` at clean up | Literal values typed into the shell (S-003) |
| Memory exhaustion | Many large signed deliveries | partner-receiver | low | medium | `RECEIVER_MAX_EVENTS` cap and 256 KiB body limit | Cap times size reaches about 25 GiB (S-004) |
| Path or query injection to the receiver | Crafted id or query on a BFF route | partner-bff | low | medium | Id pattern and `URLSearchParams` rebuild | none |
| Server-side request forgery | A caller steers the BFF to another host | partner-bff | low | high | Only the operator sets `RECEIVER_URL` | none |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 secret in a log or BFF reply | mitigated | Receiver: `src/app.ts:164-186`, `src/settings.ts:30-37`. BFF: `src/app.ts:19-27`, `src/errors.ts:20-30`, `src/receiver-client.ts:60-73`. Tests: `test-req-502-verified-receipt.test.ts:522`, `test-req-505-bff-views.test.ts:687`, `:697`, and `req-506-system-receiver-flow.spec.ts:197` |
| R-002 forged delivery stored | mitigated | `partner-receiver/src/app.ts:235-253` and `src/auth.ts:57-68`. Tests at `test-req-502-verified-receipt.test.ts:145-488` cover each auth type and each signature fault |
| R-003 timing leak | mitigated | `partner-receiver/src/auth.ts:14-26` compares SHA-256 digests with `timingSafeEqual` |
| R-004 unbounded store | mitigated, residual risk in S-004 | `partner-receiver/src/store.ts:55-60` and `src/settings.ts:79`. Test at `test-req-503-repeat-and-schema-checks.test.ts:281` |
| R-005 BFF readable by any local caller | open | `partner-bff/src/settings.ts:80` binds to loopback and `src/app.ts:57-66` allows one origin. DNS rebinding (S-001) and the `HOST` override (S-007) stay open |
| R-006 Svix cannot reach receivers in CI | mitigated, operational | `.github/workflows/ci.yml:58-67` runs Svix on the host network with a loopback allowlist. No security gap |
| R-007 body parser changes the bytes | mitigated | `partner-receiver/src/app.ts:193-196` keeps the raw string. Test at `test-req-502-verified-receipt.test.ts:133` signs and sends real bytes |
| R-008 evicted `svix-id` lands again | open, accepted | `partner-receiver/src/store.ts:84-90`. The 5-minute window bounds a replay (S-006). Test at `test-req-503-repeat-and-schema-checks.test.ts:322` |
| R-009 restart empties the store | open, accepted | By design (ADR-0021). No security gap |
| R-010 wrong `stats` count | mitigated | `partner-receiver/src/store.ts:62-67` and `:92-100` keep counts with each write. `partner-bff/src/webhook-view.ts:59-68` checks the shape |

## Recommendations

Ordered by priority:

1. Add a `Host` allowlist to the BFF before any human runs it beside a browser (S-001).
2. Serve the receiver behind TLS before any non-local use, and require `https:` in `RECEIVER_URL` for a remote receiver (S-002, S-008).
3. Change the Mac guide so no secret reaches the shell history, and pass receiver secrets to the receiver only (S-003, S-010).
4. Add rate limiting to both services before production (S-005).
5. Guard the BFF start against a non-loopback `HOST` until sign-in exists (S-007).
6. Lower the store cap or add a byte budget, and refuse a read token that equals a delivery value (S-004, S-012).
7. Replace the `tsx` start with a build step before production (S-011).
