# Security Report - Partner portal for endpoint registration

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000022-partner-portal
**Wave:** not waved
**Version:** 0.5.0

> It is advisory - the review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** medium
- **Components Reviewed:** partner-portal, plus the CI workflow and the dispatcher compose file
- **Review Scope:** all (code review, dependency audit, IaC review, threat model)

No Critical or High finding. Three Medium findings remain open. All three suit a local proof but need action before production.

## Verified Controls

These checks passed on reading the code. They carry no finding.

| Area | Evidence | Result |
|------|----------|--------|
| Token generation | `src/tokens.ts:19` draws 32 bytes from `randomBytes` and encodes them as 43 base64url characters. `src/tokens.ts:3` enforces that shape on parse | sound |
| Partner digest compare | `src/tokens.ts:32-39` checks both values are hex, checks equal length, then calls `timingSafeEqual`. The `pending` placeholder fails the hex check, so a half-created partner cannot sign in | sound |
| Operator token compare | `src/tokens.ts:42-44` hashes both sides to SHA-256 before `timingSafeEqual`, so lengths always match and no length leaks | sound |
| Operator token setting | `src/settings.ts:63-66` refuses a token under 32 characters. Error text names the variable, never the value (`src/settings.ts:20-40`) | sound |
| Hardcoded secrets | None in `src/` or `public/`. `src/server.ts:14-19` passes the Svix and operator tokens only to the client and the app | sound |
| Header injection | `src/auth-options.ts:33` limits secrets to visible ASCII 0x21 to 0x7E, so CR, LF, space and NUL are refused. `src/auth-options.ts:35` limits header names to letters, digits and hyphens. `src/auth-options.ts:34` refuses a colon in a Basic user name | sound |
| Credentials in URL | `src/auth-options.ts:182-185` refuses a URL with a user name or password | sound |
| URL scheme | `src/auth-options.ts:186-187` allows `https:` only, or `http:` when `PORTAL_ALLOW_HTTP` is true. `javascript:`, `file:` and `data:` fail | sound |
| DOM rendering | `public/app.js` uses `textContent`, `append` of text, `dataset` and `setAttribute` only. A search for `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval` and `document.write` found nothing | sound |
| Path traversal | No static file plugin. `src/app.ts:62-64` reads three fixed files at start and serves them on fixed routes (`src/app.ts:311-315`). Any other path gets the 404 handler | not applicable |
| Write-only secrets | `endpointView` (`src/app.ts:159-168`) builds the reply from metadata through `authView`, which returns type, header name and user name only. `authMetadata` (`src/auth-options.ts:272-286`) stores no secret. PUT `/auth` returns the same view (`src/app.ts:392`) | sound |
| Error paths | `UpstreamError` (`src/app.ts:85-95`) keeps the operation name and Svix status code only. The handler (`src/app.ts:271-283`) sends fixed messages for 502, 400 and 500. No Svix text, header or body reaches a reply or a log | sound |
| Log redaction | `src/app.ts:56` redacts `req.headers.authorization`. The default Fastify request serialiser logs method, URL, host and remote address only, so headers and bodies are not logged at all. Redaction is defence in depth | sound |
| Partner isolation | `requirePartner` (`src/app.ts:294-302`) sets `partnerId` only from a verified token. Every endpoint route passes that id to Svix, which scopes the endpoint by application. Get, delete, PUT `/auth` and `/secret` use it. Unit tests cover `/auth` and `/secret` (`tests/unit/test-req-403-partner-auth.test.ts:288`, `:302`). The system test covers get and delete against real Svix (`tests/system/req-406-system-portal-flow.spec.ts:82-90`) | sound |
| Path parameter checks | `src/app.ts:52-53` and `:174-196` restrict ids to `app_` or `ep_` plus letters and digits before any Svix call | sound |
| `/secret` route | `src/app.ts:395-400` returns the Svix signing secret of the caller's own endpoint only. This is by design, since the partner needs it to verify deliveries | sound, see S-004 |
| Operator routes | Token reissue checks `kind` is `partner` (`src/app.ts:345`), so the operator route cannot rotate a non-partner Svix application. Partner listing omits metadata (`src/app.ts:155-157`), so the stored hash is never returned | sound |
| Page framing and script | The page sets a `default-src 'self'` policy with `frame-ancestors 'none'` and `nosniff` (`src/app.ts:57-60`). Inline script is blocked | sound, see S-005 |
| Compose default | `src/webhook-dispatcher/deploy/compose.yaml` defaults `SVIX_WHITELIST_SUBNETS` to an empty list, so Svix keeps its private address block. The Svix API port binds to loopback | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | config | partner-portal | The portal serves plain HTTP (`src/server.ts:37`). Bearer tokens and endpoint secrets cross the wire in clear text. `HOST` defaults to `127.0.0.1` (`src/settings.ts:73`), which limits this to loopback. Setting `HOST` to a routable address exposes tokens | Put a TLS terminator in front before any non-loopback use. Document that `HOST` must stay loopback without one | open |
| S-002 | medium | auth | partner-portal | No rate limit or lockout on operator or partner auth (`src/app.ts:289-302`). Each request with a well-formed partner token triggers a Svix read before the hash check (`src/app.ts:298`), so an unauthenticated caller can drive Svix load. Brute force of the 256-bit secret is not feasible. Rate limiting is out of scope by design (`plan/current/design.md:110`) | Add per-IP rate limiting, for example `@fastify/rate-limit`, before production. Consider a short negative cache for unknown partner ids | open |
| S-003 | medium | data-exposure | partner-portal | Svix stores a custom API key header value unmasked (`src/auth-options.ts:263`). Any holder of the Svix token can read it through the Svix API. Svix masks only `Authorization` and `X-Api-Key`. Tracked as R-009 | Restrict the Svix token to the portal and dispatcher hosts. Consider restricting `headerName` to `X-API-Key` in production, or encrypting key values outside Svix | open |
| S-004 | low | data-exposure | partner-portal | Responses that carry a partner token (`src/app.ts:330-335`, `src/app.ts:351`) or a signing secret (`src/app.ts:399`) set no `Cache-Control: no-store`. Shared caches skip responses to requests with `Authorization`, but a browser cache may keep them | Set `Cache-Control: no-store` on these three routes, or on all `/v1/` replies | open |
| S-005 | low | config | partner-portal | `nosniff` and the policy header apply only to `/` and `/app.js` (`src/app.ts:256-258`). JSON replies and `/openapi.yaml` (`src/app.ts:315`) lack `nosniff`. The policy also omits `base-uri` and `form-action` | Add `X-Content-Type-Options: nosniff` in an `onSend` hook for every reply. Add `base-uri 'none'` and `form-action 'self'` to the policy | open |
| S-006 | low | injection | partner-portal | Endpoint URL checks (`src/auth-options.ts:167-193`) allow any host, including loopback, private ranges and cloud metadata addresses. Svix performs delivery and blocks private addresses by default, so the portal relies on Svix for SSRF defence. A widened `SVIX_WHITELIST_SUBNETS` removes it (R-006) | Keep the Svix default in production. Optionally refuse literal private and link-local IPs in the portal as a second layer | mitigated |
| S-007 | low | injection | partner-portal | The reserved header list (`src/auth-options.ts:37-51`) omits `Cookie`, `Forwarded`, `X-Forwarded-For`, `X-Real-IP`, `Via` and `Expect`. A partner can only send these to its own receiver, so impact is small. A receiver behind a proxy that trusts `X-Forwarded-For` could be misled | Add these names to the reserved set | open |
| S-008 | low | config | partner-portal | No cap on endpoints per partner (`src/app.ts:360-366`). A partner can create many endpoints and load Svix and the listing (`src/app.ts:368-371`) | Set a per-partner endpoint limit | open |
| S-009 | low | auth | partner-portal | Partner tokens never expire. The operator token is one static shared secret with a length check only (`src/settings.ts:63-66`). Rotation of the partner token works (`src/app.ts:343-352`) | Add token expiry or a rotation schedule. Document operator token generation from a CSPRNG | accepted |
| S-010 | low | data-exposure | partner-portal | PUT `/auth` writes headers, then metadata (`src/app.ts:386-391`). If the metadata write fails, Svix holds the new headers while the view shows the old auth type. No secret leaks | Write metadata first, or retry the metadata write before replying 502 | open |
| S-011 | informational | dependency | partner-portal | `yaml` is a runtime dependency (`package.json:16`) but only a test imports it (`tests/unit/test-u1-scaffold.test.ts:3`) | Move `yaml` to `devDependencies` | open |
| S-012 | informational | iac | ci | CI publishes Postgres on runner port 5432 with a fixed password in the workflow (`.github/workflows/ci.yml:26-29`). Svix runs on the host network with a loopback allowlist (`.github/workflows/ci.yml:57-69`). The runner is ephemeral and the job has read-only permissions, so exposure is limited to the job | Accept for CI. Keep the loopback allowlist out of every deploy file | accepted |
| S-013 | informational | auth | partner-portal | If the metadata write after partner create fails (`src/app.ts:326`), an orphan partner with a `pending` hash remains and is listed. It cannot sign in, since `pending` fails the hex check (`src/tokens.ts:33`) | Delete the application on failure, or let the operator reissue a token | mitigated |

## Dependency Audit

`npm audit --omit=dev` reports 0 vulnerabilities: 0 critical, 0 high, 0 moderate, 0 low, 0 info.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| fastify | 5.12.8 (exact pin, installed 5.12.8) | none | none | accept-risk |
| svix | 2.11.2 (exact pin, installed 2.11.2) | none | none | accept-risk |
| yaml | 2.9.1 (exact pin, installed 2.9.1) | none | none | move to devDependencies (S-011) |
| @svix-webhooks-experiment/api-events | 0.1.0 (workspace) | none | none | accept-risk |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Token theft in transit | Sniffing plain HTTP when `HOST` is routable | partner-portal | low | high | Loopback default bind | No TLS (S-001) |
| Partner token guessing | Brute force on any partner route | partner-portal | low | high | 256-bit secret, constant-time compare | No rate limit (S-002) |
| Svix load from unauthenticated callers | Well-formed fake tokens trigger Svix reads | partner-portal, webhook-dispatcher | medium | medium | Token shape check before the Svix read | No rate limit or negative cache (S-002) |
| Cross-partner access | Partner A sends partner B's endpoint id | partner-portal | low | high | Partner id comes only from the verified token. Svix scopes endpoints by application | none |
| Secret disclosure in replies or logs | Error paths, Svix error text, request logging | partner-portal | low | high | Fixed error bodies, metadata-only views, redaction, no header or body logging | none |
| Header value disclosure in Svix | Svix token holder reads a custom key header | webhook-dispatcher (Svix) | medium | medium | Svix token stays an operator secret | Svix does not mask custom names (S-003) |
| SSRF through delivery | Partner registers an internal or metadata URL | webhook-dispatcher (Svix) | low | high | Svix private address block, empty allowlist default | Portal adds no own check (S-006) |
| Header smuggling to receivers | CR or LF in a header name or value | partner-portal | low | medium | Strict patterns for names, values and user names | Some proxy headers not reserved (S-007) |
| Stored XSS in the page | Script in URL, description or error text | partner-portal | low | medium | `textContent` only, policy blocks inline script | none |
| Clickjacking | Page framed by a hostile site | partner-portal | low | low | `frame-ancestors 'none'` | none |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 secret in log or reply | mitigated | `src/app.ts:56`, `:159-168`, `:271-283`. Tests at `tests/unit/test-req-403-partner-auth.test.ts:327` and `tests/system/req-406-system-portal-flow.spec.ts` check bodies and logs |
| R-002 cross-partner access | mitigated | `src/app.ts:294-302`, `:249-254`. Unit tests cover `/auth` and `/secret`. The system test covers get and delete |
| R-003 timing leak | mitigated | `src/tokens.ts:32-44` |
| R-004 CI reachability | mitigated | `.github/workflows/ci.yml:57-69` runs Svix on the host network with a loopback allowlist |
| R-005 header write failure | mitigated | `src/app.ts:226-247` creates the endpoint disabled and deletes it on failure. A failed delete leaves it disabled |
| R-006 allowlist in production | mitigated, keep watch | Compose defaults to an empty allowlist. Only CI sets loopback. Any production deploy file must keep the default |
| R-007 injected script | mitigated | `public/app.js` uses `textContent` only. `src/app.ts:57-60` blocks inline script |
| R-008 partner listing growth | open, accepted | `src/app.ts:338-341` reads every Svix application. Accepted for a proof |
| R-009 custom header readable in Svix | open | S-003. Depends on Svix token custody |

## Recommendations

Ordered by priority:

1. Serve the portal only behind TLS, or keep `HOST` on loopback (S-001).
2. Add rate limiting on all authenticated routes before production (S-002).
3. Decide R-009. Restrict custom key header names or keep the Svix token on trusted hosts only (S-003).
4. Add `Cache-Control: no-store` to token and secret replies, and `nosniff` to every reply (S-004, S-005).
5. Reserve proxy and cookie header names, and cap endpoints per partner (S-007, S-008).
6. Keep `SVIX_WHITELIST_SUBNETS` empty in every production deploy (S-006, R-006).
7. Tidy items: metadata write order on PUT `/auth`, move `yaml` to dev dependencies, plan token expiry (S-009, S-010, S-011).
