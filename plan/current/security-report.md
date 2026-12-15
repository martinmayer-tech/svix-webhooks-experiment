# Security Report - Partner site

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000041-partner-site
**Wave:** not waved
**Version:** 0.7.0

> It is advisory - the review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low
- **Components Reviewed:** partner-site, and the "Partner site check" section of `docs/mac-run-guide.md`
- **Review Scope:** all (code review, dependency audit, threat model, run guide review)

The review found no Critical, High, or Medium finding. Two Low findings stay open. Both concern operator settings and suit a local proof.

The deployment model sets the severity. The site and the BFF both bind to loopback with no sign-in (ADR-0023, ADR-0024). The site holds no secret. The page writes no event value as markup.

`partner-bff` has no code change in this feature. Its findings from 0000023 stay in backlog entry 0000042. The section "Inherited findings" states how this feature changes their risk.

## Verified Controls

These checks passed on reading the code. They carry no finding.

| Area | Evidence | Result |
|------|----------|--------|
| Event value writes | `public/app.js:22`, `:47-55`, `:73-74`, `:80`, `:89`, `:154-155`, and `:167` write through `textContent` or `value`. No `innerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, or `Function` exists in `public/`. Test `tests/unit/test-req-601-site-settings-and-headers.test.ts:308` checks the script | sound |
| Markup in a payload | `tests/system/req-605-system-site-flow.spec.ts:103-135` delivers `<img onerror>` and `<script>` in a name. The page shows them as text, adds no element, runs nothing, and logs no policy fault | sound |
| Attribute writes | `public/app.js:96` sets `data-webhook-id` and `:101` sets `aria-label` from the event id through `dataset` and `setAttribute`. Neither attribute runs script. `:79` sets `data-event-type` from the site config allowlist | sound |
| Detail URL | `public/app.js:152` encodes the id with `encodeURIComponent`. A `/`, `?`, `#`, or `%` in an id cannot change the path or add a query. S-005 covers `.` and `..` | sound, see S-005 |
| List query | `public/app.js:38-44` builds the query through `URLSearchParams`. The cursor and the type cannot add a parameter | sound |
| Summary keys | `public/app.js:75-76` reads only the event types from the config allowlist, with `Object.hasOwn`. A `__proto__` key in a reply never reaches the page | sound |
| Page policy | `src/app.ts:139-147` sends `default-src 'self'`. `script-src`, `style-src`, `img-src`, `object-src`, `font-src`, and `frame-src` fall back to it. The policy has no `unsafe-inline` or `unsafe-eval`. `public/index.html:7` loads one same-origin script and holds no inline script or style | sound |
| `connect-src` | `src/app.ts:142` allows `'self'` for `/config.json` and the BFF origin for the data calls. Nothing else. A redirect from the BFF to another origin fails the policy | sound |
| Clickjacking | `frame-ancestors 'none'` covers the page (`src/app.ts:143`, `:197`). The page has no form, and `form-action 'none'` holds | sound, see S-007 |
| `nosniff` | The `onSend` hook at `src/app.ts:185-188` covers every route reply, the 404 included. Test at `test-req-601-site-settings-and-headers.test.ts:233` checks six routes. A malformed URL skips the hook (S-006) | sound, see S-006 |
| Header injection | WHATWG `URL` removes tab and newline and refuses `%0d%0a` in a host. `url.origin` can hold no CR or LF, so the page policy header cannot split. Fastify also refuses CR and LF in a header value | sound |
| Origin-only output | `src/settings.ts:36-51` refuses user info, a path, a query, a fragment, and any scheme other than `http` or `https`. It returns `url.origin`. Tests at `test-req-601-site-settings-and-headers.test.ts:43`, `:113`, and `:198` cover it | sound, see S-001 |
| Credentials | `public/app.js:27` sends `credentials: 'omit'`. The script reads no cookie and uses no `localStorage` or `sessionStorage`. The site holds no token. Tests at `test-req-601-site-settings-and-headers.test.ts:270`, `:316`, and `req-605-system-site-flow.spec.ts:84` check this | sound |
| Open redirect | No route redirects, and the script never sets `location` or opens a window | not applicable |
| Error exposure | `src/app.ts:161-168` sends fixed bodies for 404 and 500. `public/app.js:9` and `:64-70` show one fixed message. The status code text at `:29` stays inside a caught error and never reaches the page | sound |
| Logs | `src/app.ts:153-158` logs the method, the route, and the status code only. `:162` logs the error name only. Test at `test-req-601-site-settings-and-headers.test.ts:249` sends an auth header and a cookie and finds neither in the log | sound |
| Settings errors | `src/settings.ts:19`, `:47-49`, and `:59` name the variable and never echo a value. `src/server.ts:83` prints that message only | sound |
| Cache | `public/app.js:27` sends `cache: 'no-store'` on every BFF call, so the browser HTTP cache keeps no event data. The site replies hold no event data | sound |
| Path traversal on the site | The site has no static file plugin. `src/app.ts:123-125` reads three files once at start from fixed URLs | not applicable |
| Stale replies | `public/app.js:17-19` and `:130-158` drop a reply whose request is no longer the latest. A slow reply cannot show data from an old filter | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | low | config | partner-site | `SITE_BFF_URL` accepts a host with `*` or `;` (`src/settings.ts:36-51`). WHATWG `URL` keeps both in `url.origin`. `src/app.ts:142` writes that origin into the page policy. `http://*:3400` widens `connect-src` to any host on port 3400. `http://a;b:3400` ends the directive early. Only the operator sets the value, so no caller can steer it | Allow only letters, digits, dots, and hyphens in the host, or a bracketed IPv6 address. Refuse anything else at start | not mitigated |
| S-002 | low | config | partner-site | `SITE_BFF_URL` accepts `http:` for any host (`src/settings.ts:40`). With a remote BFF, the page reads names and emails in clear text across the network. An `https` site with an `http` BFF also fails as mixed content | Require `https:` for a BFF host other than loopback | not mitigated |
| S-003 | informational | config | partner-site | `HOST` takes any address with no warning (`src/settings.ts:72`, `src/server.ts:105`). An exposed site serves the page and the config only. A remote viewer's page calls the BFF origin on its own machine, so no event data leaves. The impact sits below the medium that R-007 assumes | Log a warning for a non-loopback `HOST`, as 0000042 proposes for the BFF | not mitigated |
| S-004 | informational | data-exposure | partner-site | The site has no `Host` header check (`src/app.ts:172-204`). DNS rebinding can read the page and `/config.json`. Neither holds a secret. A rebound page calls the BFF from a foreign origin, and the BFF CORS check refuses it | None for the proof. Add a `Host` allowlist when 0000042 adds one to the BFF | accepted |
| S-005 | informational | injection | partner-site | `encodeURIComponent` leaves `.` and `..` as they are (`public/app.js:152`). The browser then folds the path, so an id of `..` sends the detail call to `/v1/` on the BFF. The receiver stores any non-empty `svix-id` (`partner-receiver/src/app.ts:130`), so only a signed delivery can carry that id. The call stays a GET to the same BFF with no credentials. It gets 404, and the page shows the error state | Skip the call in the page for an id outside `^[A-Za-z0-9_-]{1,128}$`, the BFF id pattern | not mitigated |
| S-006 | informational | config | partner-site | A malformed URL such as `/%zz` gets the Fastify 400 reply with no `nosniff` header. The body sits outside the core-api envelope and echoes the raw path. A probe through `app.inject` showed both. The reply is `application/json`, which browsers do not render as HTML. This departs from ADR-0024, which says every reply carries `nosniff` | Map `FST_ERR_BAD_URL` through the Fastify `frameworkErrors` option to the fixed 404 envelope, or set `nosniff` in an `onRequest` hook | not mitigated |
| S-007 | informational | config | partner-site | Only `/` and `/app.js` carry the page policy (`src/app.ts:190-199`). `/config.json`, `/openapi.yaml`, `/health`, and the 404 reply carry no `frame-ancestors`. Each is JSON or YAML, so a frame of it offers no clickjacking target | None. The design limits the policy to the page on purpose | accepted |
| S-008 | informational | injection | partner-site | The page policy omits `require-trusted-types-for 'script'` (`src/app.ts:139-147`). The script uses no HTML sink, so the rule would cost nothing. It would block a future `innerHTML` write in Chromium | Add `require-trusted-types-for 'script'` to the page policy | not mitigated |
| S-009 | informational | dependency | partner-site | The `start` script runs `tsx` (`package.json:7`), a root dev dependency. The `--omit=dev` audit skips it, and a production install cannot start the site. This repeats 0000023 S-011 | Build to JavaScript and run it with `node` before production | not mitigated |
| S-010 | informational | data-exposure | run guide | The site check types no secret and puts none in a URL (`docs/mac-run-guide.md:530-599`). Set-up step 2 restarts the BFF in the second terminal (`:538-542`). That shell holds every secret the earlier check exported, so the BFF inherits them again. The claim at `:526` holds for this section only. The earlier section still writes tokens to shell history (0000023 S-003) | Fix with 0000023 S-003 and S-010 in backlog entry 0000042 | not mitigated |

## Inherited Findings

These 0000023 findings live in backlog entry 0000042. This feature changes the risk of S-001 only.

| Finding | Change in risk | Evidence |
|---------|----------------|----------|
| 0000023 S-001, BFF DNS rebinding | Rating stays medium. Likelihood rises. The site makes a browser beside a running BFF the normal use, and the guide opens Safari and Chrome with the BFF up. CORS does not stop a rebound page, since the browser treats it as same-origin | `docs/mac-run-guide.md:541`, `:564-566`. `partner-bff/src/app.ts:57-66` |
| 0000023 S-002, receiver on all interfaces | The site check keeps the receiver on `HOST=0.0.0.0` for longer. No new exposure | `docs/mac-run-guide.md:462`, `:519` |
| 0000023 S-003 and S-010, guide secrets | Unchanged. S-010 above records the restart in the same shell | `docs/mac-run-guide.md:538-542` |
| 0000023 S-007, BFF `HOST` | Unchanged. The guide keeps the BFF on loopback | `docs/mac-run-guide.md:541` |
| 0000023 S-011, `tsx` start | Now covers the site too, as S-009 | `src/partner-site/package.json:7` |

## Dependency Audit

`npm audit --omit=dev --workspace @svix-webhooks-experiment/partner-site` reports 0 vulnerabilities: 0 critical, 0 high, 0 moderate, 0 low, and 0 info. It counts 93 production dependencies. The same audit with dev dependencies also reports 0.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| fastify | 5.12.8 (exact pin) | none | none | accept-risk |
| @svix-webhooks-experiment/api-events | 0.1.0 (workspace) | none | none | accept-risk |
| yaml | 2.9.1 (dev dependency) | none | none | accept-risk |
| tsx | root dev dependency, used at run time | none | none | replace with a build step (S-009) |

The page loads no third-party script, style, or font.

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Script injection through event data | Markup in a signed payload value | partner-site | low | high | `textContent` writes and `default-src 'self'` | No Trusted Types rule (S-008) |
| Detail call steered to another route | An event id of `..` | partner-site | low | low | `encodeURIComponent`, GET only, no credentials | No id check in the page (S-005) |
| Page policy widened by a setting | `SITE_BFF_URL` with `*` or `;` in the host | partner-site | low | medium | Only the operator sets it | No host character check (S-001) |
| Event data in clear text | A remote `http` BFF | partner-site | low | medium | Loopback in the guide | No `https` rule (S-002) |
| Secret in the page | A token in config or a page request | partner-site | low | high | The site holds none. `credentials: 'omit'` | none |
| Clickjacking | A hostile page frames the site | partner-site | low | low | `frame-ancestors 'none'` on the page | none |
| Site rebinding | DNS rebinding against port 3500 | partner-site | low | low | No secret on the site. BFF CORS refuses the foreign origin | No `Host` check (S-004) |
| BFF rebinding | DNS rebinding against port 3400 | partner-bff | medium | medium | Loopback bind | No BFF `Host` check (0000023 S-001) |
| Site exposed on the network | An operator sets `HOST=0.0.0.0` | partner-site | low | low | Loopback default and docs | No start guard (S-003) |
| Content sniffing | A browser renders a reply as HTML | partner-site | low | low | `nosniff` on route replies | Malformed URL reply (S-006) |
| Secret on disk | Shell history after the Mac check | run guide | medium | low | This section types no secret | The earlier section still does (S-010) |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 markup runs as script | mitigated | `public/app.js:22-170` writes through `textContent` or `value`. `src/app.ts:141` blocks inline script. Test at `req-605-system-site-flow.spec.ts:103-135`. Residual hardening in S-008 |
| R-002 secret reaches the page | mitigated | `src/app.ts:175` config holds the BFF origin and event types only. `public/app.js:27` sends `credentials: 'omit'`. Tests at `test-req-601-site-settings-and-headers.test.ts:270`, `:316`, and `req-605-system-site-flow.spec.ts:84` |
| R-003 origin drift blocks CORS | mitigated, operational | `tests/system/support.ts:133` and `docs/mac-run-guide.md:541-547` set both from one value. `public/app.js:132-133` shows the error state on any fetch fault. No test drives a CORS refusal. No security gap |
| R-004 timing-only test failure | mitigated, operational | The specs wait on page state. No security gap |
| R-005 port 3500 clash | mitigated, operational | `src/settings.ts:71` reads `PORT`. No security gap |
| R-006 stale reply overwrites a newer one | mitigated | `public/app.js:17-19`, `:130-131`, `:143`, and `:153` |
| R-007 site bound beyond loopback | mitigated by default, residual in S-003 | `src/settings.ts:72` defaults to `127.0.0.1`. `src/partner-site/docs/quirks.md:31-33` marks loopback as the only safe bind. The review rates the impact low, below the register's medium |
| R-008 slow load spec | mitigated, operational | `req-605-system-site-flow.spec.ts:144` sends deliveries in batches of 50. No security gap |
| A-001 Chromium applies `connect-src` to a cross-origin fetch | confirmed | The page reads the BFF under the policy in `req-605-system-site-flow.spec.ts:46`. The spec at `:110-116` records no policy fault |
| A-002 BFF replies hold all the page shows | confirmed | `public/app.js:72-121` reads only BFF contract fields. No security gap |
| A-003 CI runs the specs with no new step | confirmed | `.github/workflows/ci.yml:85` runs `npm run test:system`. No security gap |

## Recommendations

Ordered by priority:

1. Close 0000023 S-001 through backlog entry 0000042 before a human runs the site beside real data. The site makes a browser beside the BFF the normal use.
2. Check the host characters in `SITE_BFF_URL`, and require `https:` for a BFF host other than loopback (S-001, S-002).
3. Map the malformed URL reply to the fixed envelope with `nosniff`, so the build matches ADR-0024 (S-006).
4. Skip the detail call for an id outside the BFF id pattern, and add `require-trusted-types-for 'script'` (S-005, S-008).
5. Replace the `tsx` start with a build step before production (S-009).
6. Fix the guide's shell history and shell inheritance with 0000042 (S-010).
