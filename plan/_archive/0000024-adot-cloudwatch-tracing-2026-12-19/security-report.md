# Security Report - Tracing through ADOT to CloudWatch

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Wave:** not waved
**Version:** 0.8.0

> It is advisory. The review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** medium. After the P3 fixes for S-002 and S-003, S-001 is the one open Medium finding
- **Components Reviewed:** tracing, its wiring in the six services, the CI collector step, and the "CloudWatch tracing check" in `docs/mac-run-guide.md`
- **Review Scope:** all (code review, dependency audit, threat model, run guide review, and two local probes of the package)

The review found no Critical or High finding. Two Medium findings stay open. Five Low and four informational findings stay open too.

The export filter holds. A probe sent a query token and a `sig` value through `fetch` inside a traced process. No URL, query, or header reached an exported span.

The two Medium findings sit at the trust edges. A remote caller steers the trace id and the sampled flag of every server span (S-001). The Mac guide hands the whole `~/.aws` folder to a Docker Hub image pinned by tag (S-002).

The probes ran in the cloud session through `node --import tsx` with an in-memory exporter. They used no AWS value and sent nothing to AWS.

## Verified Controls

These checks passed on reading the code or in the probes. They carry no finding.

| Area | Evidence | Result |
|------|----------|--------|
| Endpoint check | `src/tracing/src/settings.ts:44-59` refuses user info, a query, a fragment, and any scheme but `http` or `https`. The error at `:54-56` names the variable and never repeats the value | sound |
| Export warning | `src/tracing/src/start.ts:46` logs the endpoint origin only. `:64` passes `new URL(...).origin`, so no path reaches the log | sound |
| Attribute allowlist | `src/tracing/src/export-filter.ts:9-19` holds nine keys. `:30-36` filters span attributes, event attributes, and link attributes. `src/tracing/src/start.ts:64` wraps every exporter, the test exporter included | sound, see S-005 |
| Undici URL attributes | `@opentelemetry/instrumentation-undici` 0.37.0 sets `url.full` and `url.query` (`dist/undici.mjs:123`, `:127`). It redacts only seven query keys. The allowlist drops both keys. A probe with `?token=sk_secret&sig=1` exported `http.request.method`, `server.address`, `server.port`, and `http.response.status_code` only | sound |
| Header capture | `src/tracing/src/start.ts:89` passes empty request and response header lists to the undici instrumentation | sound |
| Credential URL | A probe called `fetch` on a URL with `user:pw@`. Node refused it before any span started, so no user info reaches a span | sound |
| Server span names | `src/tracing/src/plugin.ts:82-86` names the span from `request.routeOptions.url`, the route template. A probe sent `/nope/secret-token-in-path?x=1`. The 404 span was named `GET` with no `http.route`. No raw path reaches a name | sound |
| Event span names | `src/tracing/src/event-span.ts:24` builds the name from the event type. The dispatcher calls `validateEvent` first (`src/webhook-dispatcher/src/consumer.ts:67`). The receiver sets attributes after the signature and schema checks (`src/partner-receiver/src/app.ts:238-253`) | sound |
| X-Ray header parse | `src/tracing/src/xray-header.ts:38-42` returns `undefined` for an empty header. A probe returned `undefined` for `garbage` and for an all-zero trace id. A 400 KB header with junk pairs parsed to the valid ids only, with no throw. Node caps HTTP headers at 16 KB | sound, see S-001 |
| Log fields | `src/tracing/src/plugin.ts:46-49` binds `trace_id` and `span_id` only. Neither is a secret | sound |
| Request memory | `src/tracing/src/plugin.ts:27` keys open spans in a `WeakMap`. `src/tracing/src/start.ts:63-68` sets a batch of at most 512 spans, and the processor drops spans beyond its queue | sound |
| Shutdown | `src/tracing/src/start.ts:28-30` and `:124-133` bound each export to 1 s and the stop to 2 s. A dead collector cannot hold a service open | sound |
| No AWS read in tracing | `src/tracing/src/` holds no `AWS_` string and no `process.env` read. Each service passes `process.env` to `startTracing`, which reads three `OTEL_` names (`src/tracing/src/settings.ts:82-88`) | sound, see S-007 |
| Test child env | `src/tracing/tests/system/support.ts:64-66` withholds every `AWS_`, `OTEL_`, and `TRACE_` name and `SVIX_JWT_SECRET`. `:72-86` filters by key name and never reads an `AWS_` value. `:61` adds a dummy pair that the fake ignores | sound |
| SQS key seam | `src/webhook-dispatcher/src/sqs-api.ts:9` and `:21` accept a key pair as a test seam. Only `tests/unit/test-req-802-event-trace.test.ts:188` passes one, with dummy values | sound |
| CI collector | `.github/workflows/ci.yml:94` passes only `TRACE_SINK_URL` to the container. `:95` mounts `test.yaml` read-only. `src/tracing/collector/test.yaml:8` binds `127.0.0.1:4318`, so the host network adds no outside reach. `:9-10` keep the job at `contents: read` | sound, see S-003 |
| Test sink bind | `src/tracing/tests/system/trace-sink.ts:142` listens on `127.0.0.1` | sound |
| Mac collector port | `docs/mac-run-guide.md:642` publishes `127.0.0.1:4318:4318`. It passes `AWS_PROFILE` and `AWS_REGION` by name with no value. Test `test-req-806-mac-cloudwatch-check.test.ts:132-136` checks the command | sound, see S-002 and S-009 |
| Collector configs | `src/tracing/collector/cloudwatch.yaml` and `test.yaml` hold no key. The two `${env:...}` values at `cloudwatch.yaml:18` and `test.yaml:16` come from the operator or the workflow only | sound |
| Exact pins | `src/tracing/package.json:17-27` pins all 11 OpenTelemetry packages exactly. `package-lock.json` holds one copy of each `@opentelemetry` package. Test `test-req-803-tracing-exports.test.ts:36` fails if a service imports one | sound |
| Span scan in CI | `tests/system/req-805-system-trace-flow.spec.ts:287-325` checks every sink span. It covers attributes, resource attributes, event attributes, and names against the allowlist and every run secret | sound, see S-005 |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | injection | tracing | Every server span trusts the caller's trace context (`src/tracing/src/plugin.ts:35-39`). `src/tracing/src/start.ts:69-73` sets no sampler, so the SDK default follows the parent. `:83` reads both W3C and X-Ray headers. A probe showed three effects. A `traceparent` flag of `00` or `Sampled=0` drops the span and the log `trace_id`. A caller's own trace id is kept as sent. An old epoch prefix such as `00000001` is kept too, which X-Ray may refuse. The receiver runs on `HOST=0.0.0.0` in the guide (`docs/mac-run-guide.md:463`), so a LAN host can hide its requests or plant spans in another trace. The dispatcher trusts `AWSTraceHeader` the same way (`src/webhook-dispatcher/src/consumer.ts:99`) | Use an always-on sampler so a caller cannot turn spans off. On the receiver, start a new root span and keep the caller context as a link only. Drop an incoming trace id whose epoch prefix is outside X-Ray's window | not mitigated |
| S-002 | medium | credentials | run guide | `docs/mac-run-guide.md:642` mounts the whole `~/.aws` folder into `amazon/aws-otel-collector:v0.51.0`. The image comes from Docker Hub by tag (ADR-0028). The container can read every profile, every static key, and the SSO token cache, not just `{profile}`. The `:ro` flag stops writes only. A moved or hijacked tag would run with the operator's AWS keys | Pin the image by digest. Mount a folder that holds the test profile only, or pass short-lived keys for that profile alone | mitigated in P3. The guide passes one profile through an env file and pins the digest |
| S-003 | low | dependency | CI workflow | `.github/workflows/ci.yml:92-96` and `src/tracing/tests/system/support.ts:34` pull the collector by tag. With `--network host` the container reaches every runner loopback port, the Postgres service and the Svix server included. The job passes it no secret | Pin the image by digest in both places | partly mitigated in P3. CI and the spec pin the digest. The host network stays |
| S-004 | low | data-exposure | tracing | The propagator writes `traceparent` and `X-Amzn-Trace-Id` on every outbound `fetch` (`src/tracing/src/start.ts:82-90`). A probe saw both headers reach a plain HTTP server. A caller's `tracestate` rides along as well. With a hosted Svix, internal trace ids would leave the trust boundary | Add an undici `ignoreRequestHook` or a host check, so only internal hosts get the headers | not mitigated |
| S-005 | low | data-exposure | tracing | `filterSpan` copies the span status unchanged (`src/tracing/src/export-filter.ts:30-36`). The undici instrumentation writes `error.message` into it (`dist/undici.mjs:239-241`). The CI span scan skips the status and the links (`req-805-system-trace-flow.spec.ts:309-324`). A probe saw `fetch failed` only, with no URL. A future error text could still carry a value | Clear `status.message` in `filterSpan`, and scan the status and links in AC-3 | not mitigated |
| S-006 | low | config | run guide | The tracing check types secrets on command lines. `docs/mac-run-guide.md:665` exports `SVIX_AUTH_TOKEN`. `:671` puts `CORE_API_KEYS` on the command line. `:683` puts the API key in `curl` arguments. Each lands in shell history, and `:683` shows in the process list. This repeats 0000023 S-003 | Fix with 0000023 S-003 in backlog entry 0000042 | not mitigated |
| S-007 | low | config | tracing | `OTLPTraceExporter` at `src/tracing/src/start.ts:62` reads more `OTEL_EXPORTER_OTLP_` variables from `process.env`. They include `_HEADERS`, `_CERTIFICATE`, `_CLIENT_KEY`, `_TIMEOUT`, and `_COMPRESSION`. `src/tracing/src/settings.ts:76-78` says the package reads three variables and no other. A stray header variable goes to the collector unchecked | Pass explicit `headers` and a fixed `timeoutMillis` and `compression` to the exporter, or document the extra variables | not mitigated |
| S-008 | informational | config | tracing | A malformed URL such as `/%zz` exports no span. A probe of seven requests exported four, and this request was one of the three missing. On Fastify's bad URL path, no span from `src/tracing/src/plugin.ts:55-61` reaches the exporter. Such probes leave no trace | End the span in an `onError` hook, or map `FST_ERR_BAD_URL` through `frameworkErrors` | not mitigated |
| S-009 | informational | config | tracing | `src/tracing/collector/cloudwatch.yaml:10` binds `0.0.0.0` inside the container. The guide publishes the port on `127.0.0.1` only. Another container on the same Docker bridge network can still post spans with no auth. The collector then writes them to X-Ray under the operator's identity | Run the collector on its own Docker network, or add a `bearertokenauth` extension | not mitigated |
| S-010 | informational | config | tracing | Neither config sets `service.telemetry` (`src/tracing/collector/cloudwatch.yaml:22-27`, `test.yaml:20-25`). The collector's own metrics endpoint then uses the image default. The review did not run the image, so that bind address stays unverified. Under `--network host` in CI, it would bind on the runner | Set `service.telemetry.metrics.level: none`, or bind it to `127.0.0.1` in both configs | not verified |
| S-011 | informational | dependency | tracing | Each service starts through `tsx` and loads `src/tracing/src/index.ts` as source (`src/tracing/package.json:6-9`). The `--omit=dev` audit skips `tsx`. This repeats 0000023 S-011 | Build to JavaScript before production | not mitigated |

## Inherited Findings

These findings live in backlog entries 0000042 and 0000043. This feature changes the risk of two of them.

| Finding | Change in risk | Evidence |
|---------|----------------|----------|
| 0000023 S-002, receiver on all interfaces | Likelihood rises. The receiver now also takes a caller trace context from the network, which S-001 covers | `docs/mac-run-guide.md:463`. `src/tracing/src/plugin.ts:35` |
| 0000023 S-003, guide secrets in history | Unchanged in kind. The tracing check adds three more cases, which S-006 records | `docs/mac-run-guide.md:665`, `:671`, `:683` |
| 0000023 S-011, `tsx` start | Now covers the tracing package too, as S-011 | `src/tracing/package.json:6-9` |
| 0000041 S-001 to S-010, partner site | Unchanged. The site gains the plugin and no new route | `src/partner-site/src/app.ts:67-72`, `:96` |

## Dependency Audit

`npm audit --omit=dev` at the repo root reports 0 vulnerabilities: 0 critical, 0 high, 0 moderate, 0 low, and 0 info. It counts 118 production dependencies. The full audit with dev dependencies also reports 0.

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| @opentelemetry/api | 1.10.0 (exact pin) | none | none | accept-risk |
| @opentelemetry/sdk-trace, core, resources, context-async-hooks | 3.2.0 (exact pins) | none | none | accept-risk |
| @opentelemetry/exporter-trace-otlp-http, instrumentation | 0.303.0 (exact pins) | none | none | accept-risk, see S-007 |
| @opentelemetry/instrumentation-undici | 0.37.0 (exact pin) | none | none | accept-risk, see S-004 |
| @opentelemetry/propagator-aws-xray | 3.0.0 (exact pin) | none | none | accept-risk |
| @opentelemetry/id-generator-aws-xray | 3.0.1 (exact pin) | none | none | accept-risk |
| @opentelemetry/semantic-conventions | 1.45.0 (exact pin) | none | none | accept-risk |
| amazon/aws-otel-collector | v0.51.0 (tag, no digest) | not scanned | unknown | pin by digest (S-002, S-003) |

npm does not scan the collector image. The review ran no image scanner.

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Secret in a span | A token in a URL, header, or body | tracing | low | high | Export allowlist, no header capture, AC-3 scan | Status message unfiltered (S-005) |
| Trace evasion | `traceparent` flag `00` or `Sampled=0` | all six services | medium | medium | none | Parent-based sampling (S-001) |
| Trace poisoning | A chosen trace id joins another trace | all six services | medium | low | none | No new root at the edge (S-001) |
| AWS key theft | A hijacked collector tag reads `~/.aws` | run guide | low | high | Read-only mount | Tag pin and whole-folder mount (S-002) |
| Runner access | A hijacked collector tag on the host network | CI workflow | low | medium | No secret passed, `contents: read` | Tag pin (S-003) |
| Trace id leak | Outbound headers to an outside host | tracing | low | low | Svix runs locally today | No host check (S-004) |
| Forged spans in X-Ray | Another container posts to port 4318 | run guide | low | low | Port published on loopback | Bridge network reach (S-009) |
| Collector flood | Many requests, each with a span | all six services | low | low | Batch size and queue bound | none |
| Secret on disk | Shell history after the Mac check | run guide | medium | low | none | S-006 |

## Risk Register Cross-Reference

| Risk | Status after review | Evidence |
|------|--------------------|----------|
| R-001 span leaks a secret | mitigated, residual in S-005 | `src/tracing/src/export-filter.ts:9-36`. `src/tracing/src/start.ts:64` and `:89`. `req-805-system-trace-flow.spec.ts:287-325`. Probe of a token query |
| R-002 agent uses AWS variables | mitigated in code, residual in S-002 | No `AWS_` read in `src/tracing/src/`. `support.ts:64-86`. `.github/workflows/ci.yml:93-96` passes no AWS value. The review read no `AWS_` value |
| R-003 fakes carry the header where AWS drops it | open, operational | The Mac check is the only proof. No security gap |
| R-004 tracing slows `core-api` | mitigated, operational | Batch export off the request path (`src/tracing/src/start.ts:63-68`). No security gap |
| R-005 collector pull limit | open, residual in S-003 | `.github/workflows/ci.yml:92`. Tag pull, no digest |
| R-006 OpenTelemetry version drift | mitigated | `src/tracing/package.json:17-27`. One lockfile copy of each package |
| R-007 ESM patching misses a span | mitigated | No loader hook. `src/tracing/src/plugin.ts:111-118` uses Fastify hooks. Undici uses diagnostics channels |
| R-008 Svix call starts a new trace | mitigated | `src/webhook-dispatcher/src/consumer.ts:106` runs each call in its process span |
| R-009 bad endpoint stops each service | mitigated | `src/tracing/src/settings.ts:54-56` names the variable. `src/core-api/src/server.ts:25-30` exits with code 1 |
| R-010 export errors flood the logs | mitigated | `src/tracing/src/start.ts:40-54` logs one warning per run of failures |
| R-011 export delay check flaky | mitigated, operational | No security gap |
| R-012 personal data in CloudWatch | mitigated | The allowlist holds no name or email key. Event ids are UUIDs. Residual in S-005 |
| A-001 EventBridge copies `TraceHeader` | open | The Mac check proves it. No security gap |
| A-002 X-Ray accepts the id generator | open | Caller trace ids bypass the generator (S-001) |
| A-003 Docker Hub serves the image | confirmed in CI | Tag pull, see S-002 and S-003 |
| A-004 `event.id` becomes an annotation | open | `src/tracing/collector/cloudwatch.yaml:20`. No security gap |
| A-005 undici traces the Svix SDK `fetch` | open | A probe exported a client span for a plain `fetch`. The review did not probe the Svix SDK. No security gap |
| A-006 collector accepts an empty body | confirmed | `.github/workflows/ci.yml:98`. No security gap |

## Recommendations

Ordered by priority:

1. Pin the collector image by digest, and mount only the test profile into the Mac collector (S-002, S-003).
2. Stop callers from choosing the sampled flag and the trace id at the service edge (S-001).
3. Clear the span status message in the filter, and widen the AC-3 scan to the status and links (S-005).
4. Send trace headers only to internal hosts (S-004).
5. Pass explicit exporter options, so the package reads only its three variables (S-007).
6. Set the collector telemetry bind, and run the Mac collector on its own network (S-009, S-010).
7. Fix the guide's shell history with 0000023 S-003 in backlog entry 0000042 (S-006).
