# Security Report - End-to-end proof and Mac run guide

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Wave:** not waved
**Version:** 0.9.0

> It is advisory. The review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** medium before the P3 fixes, low after them. P3 fixed S-001, S-002, S-007, S-008, and S-011. No Medium finding stays open
- **Components Reviewed:** end-to-end (`src/end-to-end/`), the coverage table in `docs/mac-run-guide.md`, `product.yml`, and `package-lock.json`
- **Review Scope:** all (code review, dependency audit, threat model, run guide review, and two local probes)

The review found no Critical or High finding. One Medium finding stays open. Seven Low and three informational findings stay open too. No service code changed.

The AWS filter holds for every service child. A probe passed a runner environment with eight withheld keys through `childEnv`. Each withheld key was gone, and only the dummy pair remained.

The filter is a denylist, though. Every other runner secret reaches all twelve service children (S-001). The Chromium process gets the whole runner environment, runner `AWS_` values included (S-002).

The probes ran through `npx tsx` against the exported `childEnv`. They printed key names and a compare with the dummy value only. The review read no `AWS_` value and started no stack.

## Verified Controls

These checks passed on reading the code or in the probes. They carry no finding.

| Area | Evidence | Result |
|------|----------|--------|
| AWS key filter | `src/end-to-end/tests/system/support.ts:75-83` withholds every `AWS_`, `OTEL_`, `TRACE_`, and `E2E_` key and `SVIX_JWT_SECRET`. `:92` filters by key name, so no withheld value is read | sound, see S-001 |
| Dummy AWS pair | `support.ts:69` sets `test`/`test` and `eu-west-2`. `:96` puts it over the filtered base. The SDK's environment provider comes first, so `~/.aws` and container sources never load | sound |
| AWS endpoints | `support.ts:351` and `:354-355` point EventBridge and SQS at fake AWS on loopback. No child can reach real AWS with the dummy pair | sound |
| Probe of the filter | A runner set held `AWS_SECRET_ACCESS_KEY`, `AWS_PROFILE`, `AWS_CONTAINER_CREDENTIALS_FULL_URI`, `AWS_WEB_IDENTITY_TOKEN_FILE`, `E2E_TEST_API_KEY`, `SVIX_JWT_SECRET`, `OTEL_X`, and `TRACE_SINK_URL`. None reached the output. The live session check found three `AWS_` names, all with dummy values | sound |
| Live filter test | `tests/system/req-901-full-flow.spec.ts:111-123` checks a fixed runner set and the live one. The live check reads key names and compares only to the dummy pair | sound |
| Secrets per child | Each child gets only its own secret. `core-api` gets the API key (`support.ts:348`). The dispatcher and portal get the Svix token (`:358`, `:362`). Receivers and BFFs get their own path's values (`:410-426`, `:439-441`) | sound |
| Run secrets | `playwright.config.ts:39-51` makes each secret with `randomBytes` or `randomUUID`. `:29-36` signs a Svix token that expires in 1 h | sound, see S-005 |
| CI Svix secret | `.github/workflows/ci.yml:19` builds `SVIX_JWT_SECRET` from the run id and attempt. It is a throwaway, not a stored secret | sound |
| Loopback binds | `support.ts:96` sets `HOST=127.0.0.1` for every child. All six services default `HOST` to `127.0.0.1`, for example `src/partner-portal/src/settings.ts:73`. Fake AWS and its front bind `127.0.0.1` (`support.ts:207`, `:222`, `:239`) | sound, see S-009 |
| Ports | `support.ts:10-33` fixes 3800 to 3803, 3810 to 3813, 3820 to 3823, 3830, and 4040. The inner fake AWS takes a free port on loopback (`:222`). `src/end-to-end/component.yml:12` lists the ranges | sound |
| Stop by pid | `support.ts:118` spawns `process.execPath` directly, so the pid is the server. `:159-166` sends SIGTERM, then SIGKILL after 5 s. `:100-103` kills the rest on worker exit | sound, see S-006 |
| Svix delete scope | `support.ts:459` deletes `/app/{partner.id}/`. The id is the Svix application id that this run's portal call created (`src/partner-portal/src/app.ts:335-345`). Svix assigns it, so no other run shares it | sound, see S-007 and S-008 |
| Scan list | `req-901-full-flow.spec.ts:89-99`, `:102`, and `:161` add 21 values. They cover every REQ-903 secret, the signing secrets with and without `whsec_`, and the encoded Basic header. `:300` asserts the count | sound, see S-003 |
| Scan sources | `req-901-full-flow.spec.ts:76` scans each BFF reply. `:81-84` scans page markup and text. `:302` scans all 12 process logs. A finding names the source only (`support.ts:283-285`) | sound, see S-003 |
| Page reads | `req-901-full-flow.spec.ts:238` parses `pre#detail-data` text with `JSON.parse`. Nothing from a page is evaluated, rendered, or built into a selector | sound |
| Paths | `support.ts:41` builds `srcDir` from component names that are code literals. `:334` passes the fixed script `src/server.ts`. `tests/unit/test-req-904-mac-coverage-map.test.ts:4-6` reads two fixed files | sound |
| Playwright artefacts | `playwright.config.ts:63` turns trace off. Screenshot and video stay at their `off` default. `.gitignore:19-20` ignores `test-results/` and `playwright-report/`. `.github/workflows/ci.yml` has no upload step | sound, see S-004 |
| Guide change | `docs/mac-run-guide.md:22-33` adds a table of spec paths and anchors only. It adds no command, value, or credential | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | credentials | end-to-end | `childEnv` copies every runner key that `isWithheld` does not name (`support.ts:75-97`). A probe in this session passed `GH_TOKEN`, `GITHUB_TOKEN`, `CLOUDSDK_AUTH_ACCESS_TOKEN`, and `CLAUDE_CODE_MESSAGING_TOKEN` to each child. `NODE_OPTIONS` passes too, so a runner value can load code into all twelve services. Runner service settings such as `SVIX_AUTH_TOKEN` or `RECEIVER_AUTH_TOKEN` pass into children that do not set them. A failed start prints the whole child output (`support.ts:144`, `:154`). Lower-case `aws_` keys also pass, though the AWS SDK reads only upper-case names | Build the child environment from an allowlist, such as `PATH`, `HOME`, `TMPDIR`, `LANG`, and `SVIX_SERVER_URL`. Drop `NODE_OPTIONS` | mitigated in P3. Children inherit an allowlist of five runner keys |
| S-002 | low | credentials | end-to-end | `playwright.config.ts:56-65` sets no `launchOptions.env`. Playwright then launches Chromium with the worker's `process.env` (`node_modules/playwright-core/lib/coreBundle.js:39798`). In this session that holds runner `AWS_` values, `SVIX_JWT_SECRET`, and every `E2E_` secret. The design says no child process inherits an `AWS_` value. Chromium ignores these keys, and pages cannot read them | Set `use.launchOptions.env` to `childEnv(process.env, {})` or a short allowlist | mitigated in P3. Chromium gets the same allowlist through launchOptions |
| S-003 | low | data-exposure | end-to-end | The scan has three gaps. `req-902-edge-cases.spec.ts:47-51` reads BFF replies with no scan, and that spec scans no page or log. The log scan runs only in the last test (`req-901-full-flow.spec.ts:302`), so serial mode skips it when an earlier test fails. A failed start then prints raw child output to the CI log (`support.ts:144`, `:154`) | Scan in `afterAll` in both specs. Redact each run secret from child output before it enters an error message | not mitigated |
| S-004 | low | data-exposure | end-to-end | On a failed test Playwright writes `error-context.md` with an aria page snapshot (`node_modules/playwright/lib/index.js:700-709`). The snapshot holds each input's `value`, password fields included. The portal fields at `support.ts:380` and `req-901-full-flow.spec.ts:137-144` can hold the partner token, Bearer token, API key, and Basic password. The file is gitignored, and CI uploads nothing, but it stays on a developer's disk | Clear the form fields before each assertion that can fail, or set `outputDir` to a temporary folder that the run deletes | not mitigated |
| S-005 | low | config | end-to-end | `??=` at `playwright.config.ts:43-51` keeps any `E2E_TEST_` value the runner already holds. A developer who exports one gets the same value every run, so "random per run" fails without a warning. A preset `E2E_TEST_SVIX_TOKEN` for another server would also drive the delete at `support.ts:459` | Assign the values only when a run marker is unset, and set that marker in the same step. Fail when a value is preset without the marker | not mitigated |
| S-006 | low | config | end-to-end | `support.ts:101` stops children on the `exit` event only. Node skips that event when a signal kills the worker. Orphans then hold ports 3800 to 3830 and the next run fails at start | Add `SIGINT` and `SIGTERM` handlers, or spawn each child in its own process group and kill the group | not mitigated |
| S-007 | low | injection | end-to-end | Server ids go into URL paths without `encodeURIComponent`. The Svix delete (`support.ts:459`) and the secret read (`:399`) use them. So do the `core-api` writes (`req-901-full-flow.spec.ts:173`, `:179`, `:186`, `:191`, `:192`, `:193`, `:199`). An id that held `../` would steer the delete to another path in the same Svix organisation. Today Svix assigns each id | Encode each id with `encodeURIComponent` before it enters a path | mitigated in P3. Ids go through encodeURIComponent |
| S-008 | low | config | end-to-end | The Svix delete ignores its result (`support.ts:459-462`). A 401, 404, or network error leaves the application in the shared default organisation without a trace. If the partner create fails after Svix made the application, `partner` stays unset (`support.ts:372-373`), so nothing deletes it | Log the delete status without the token. Track the application id as soon as the portal returns one | mitigated in P3. A failed Svix delete fails the run |
| S-009 | informational | config | end-to-end | `childEnv` spreads `extra` last (`support.ts:96`). An `extra` value would override `HOST` or the dummy AWS pair. No caller passes either today | Spread `DUMMY_AWS` and `HOST` after `extra`, or reject those keys | not mitigated |
| S-010 | informational | credentials | end-to-end | The Svix token signs for the server's default organisation (`playwright.config.ts:33`). It grants full access there for 1 h. Every workspace suite in the CI job shares that organisation. The suite uses it only for its own application | Accept for a throwaway CI server. Do not point `SVIX_SERVER_URL` at a shared Svix | accepted |
| S-011 | informational | config | end-to-end | The fake AWS front parses each `PutEvents` body with `JSON.parse` inside an unguarded promise (`support.ts:198-200`, `:226`). A malformed body from any loopback process raises an unhandled rejection, which ends the worker | Catch the parse error and answer 400 | mitigated in P3. A body that is not JSON passes through unrecorded |

## Inherited Findings

| Finding | Change in risk | Evidence |
|---------|----------------|----------|
| 0000023 S-011, `tsx` start | Unchanged. The suite starts each service from source with `node --import tsx`, in tests only | `support.ts:118` |
| 0000024 S-006, guide secrets in history | Unchanged. The new guide section holds no command | `docs/mac-run-guide.md:22-33` |

## Dependency Audit

`npm audit --omit=dev` at the repo root reports 0 vulnerabilities over 120 production dependencies. The full `npm audit` reports 0 vulnerabilities over 303 dependencies. The lock file diff adds 8 lines. They are the workspace link `node_modules/@svix-webhooks-experiment/end-to-end` and the entry `src/end-to-end`. It adds no package. `src/end-to-end/package.json:1-11` declares no dependency.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| @playwright/test (root dev, reused) | 1.63.0 | none | none | accept-risk, see S-002 and S-004 |
| tsx, vitest, typescript (root dev, reused) | unchanged | none | none | accept-risk |
| @svix-webhooks-experiment/end-to-end | 0.9.0 (workspace link) | none | none | none |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| AWS key reaches a service | Runner `AWS_` value inherited by a child | end-to-end | low | high | Key-name filter and dummy pair | none for services |
| AWS key reaches the browser | Playwright passes `process.env` to Chromium | end-to-end | medium | low | Chromium ignores the keys | S-002 |
| Other runner secret in a child | Denylist filter | end-to-end | high | medium | Services log no environment | S-001 |
| Code load into children | Runner `NODE_OPTIONS` | end-to-end | low | high | none | S-001 |
| Secret in CI log | Failed start prints child output | end-to-end | low | medium | Services keep secrets out of logs | S-003 |
| Secret on disk | `error-context.md` aria snapshot | end-to-end | medium | low | Gitignored, no CI upload | S-004 |
| Wrong Svix application deleted | Crafted id or preset token | end-to-end | low | medium | Svix assigns the id | S-005, S-007 |
| Leftover Svix applications | Failed delete or failed create | end-to-end | medium | low | Fresh partner each run | S-008 |
| Network reach into the stack | A LAN host calls a service | end-to-end | low | medium | Every bind is loopback | none |
| Port hold after a crash | Worker killed by a signal | end-to-end | low | low | `exit` handler | S-006 |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 twelve processes slow or flaky | mitigated, operational | `support.ts:141-156` waits 30 s per health check. `:50-61` polls with a limit. No security gap |
| R-002 stale Svix application | partly mitigated | Fresh partner per run (`support.ts:367-373`). Delete in `afterAll` (`:458-463`). Result unchecked, see S-008 |
| R-003 port clash | mitigated | `support.ts:10-33`. `component.yml:12` |
| R-004 secret in a page, reply, or log | mitigated for REQ-901 and REQ-903, open in REQ-902 | `req-901-full-flow.spec.ts:76`, `:81-84`, `:89-102`, `:161`, `:300-303`. Gaps in S-003 and S-004 |
| R-005 child inherits an `AWS_` value | mitigated for service children, open for Chromium | `support.ts:75-97`. Probe and `req-901-full-flow.spec.ts:111-123`. Browser gap in S-002 |
| R-006 portal shows a secret by design | mitigated | `req-901-full-flow.spec.ts:82-83` scans markup and text. The portal inputs are `type="password"`. No security gap |
| R-007 flow time fails on a slow host | mitigated, operational | `req-901-full-flow.spec.ts:290-293` logs p95 and the largest sample. No security gap |
| R-008 fake AWS change breaks the suite | mitigated, operational | `support.ts:7` imports the fake. No security gap |
| R-009 late stray event | mitigated, operational | `req-902-edge-cases.spec.ts:24` and `:180-185` wait 5 s. No security gap |
| R-010 fake data looks personal | mitigated | `req-901-full-flow.spec.ts:184` and `:197` use `@example.test` and a random suffix |
| A-001 Svix delivers per endpoint | open, operational | `req-902-edge-cases.spec.ts:189-212` proves it. No security gap |
| A-002 Svix delivers within 2 s | open, operational | No security gap |
| A-003 portal takes loopback `http` | confirmed by design | `support.ts:364` turns the flag on in the test portal only. Svix in CI allows `127.0.0.1/32` only (`.github/workflows/ci.yml:70`) |
| A-004 two stacks fit in 3 minutes | open, operational | Each spec starts its own stack. No security gap |

## Recommendations

Ordered by priority:

1. Build each child environment from an allowlist and drop `NODE_OPTIONS` (S-001).
2. Pass a filtered environment to Chromium through `launchOptions.env` (S-002).
3. Run the secret scan in `afterAll` of both specs, and redact secrets from start errors (S-003).
4. Keep `error-context.md` out of the workspace, or clear secret fields first (S-004).
5. Fail when a run secret is preset, and encode each id in a URL path (S-005, S-007).
6. Log the Svix delete status, and track the application id as soon as it exists (S-008).
7. Add signal handlers or process groups for child clean-up (S-006).
