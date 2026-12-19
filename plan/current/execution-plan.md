# Execution Plan - Tracing through ADOT to CloudWatch

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Version:** 0.8.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-801-tracing-package.md](requirements/req-801-tracing-package.md) | The `tracing` package: settings, SDK start, server spans, the export filter, the X-Ray helpers, and the warning and flush rules |
| [req-802-event-trace.md](requirements/req-802-event-trace.md) | The publish span and `TraceHeader`, the fakes that carry it, and the dispatcher process span |
| [req-803-partner-services.md](requirements/req-803-partner-services.md) | Spans from the portal, receiver, BFF, and site, with the receiver event attributes |
| [req-804-log-correlation.md](requirements/req-804-log-correlation.md) | `trace_id` and `span_id` on each request log line |
| [req-805-system-trace-flow.md](requirements/req-805-system-trace-flow.md) | The system test through a real ADOT collector, the targets, the span scan, and the CI step |
| [req-806-mac-cloudwatch-check.md](requirements/req-806-mac-cloudwatch-check.md) | The Mac guide CloudWatch section, the `awsxray` config, and its guide test |

The brief criteria map to the requirements as follows.

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-801 AC-1 and AC-2, REQ-803 AC-1, and REQ-805 AC-1 for all six names |
| AC-2 | REQ-802 AC-1 to AC-3, and REQ-805 AC-1 |
| AC-3 | REQ-803 AC-2 and AC-3, and REQ-805 AC-1 |
| AC-4 | REQ-804 AC-1 to AC-3 |
| AC-5 | REQ-805 AC-1 |
| AC-6 | REQ-805 AC-2 and AC-3, and REQ-801 AC-2 |
| AC-7 | REQ-806 AC-1 to AC-3 |

The brief error path maps to REQ-801 AC-3. Its first-run path maps to REQ-801 AC-1.

## Tests per requirement

| Requirement | Suite | File |
|-------------|-------|------|
| REQ-801 | Vitest | `src/tracing/tests/unit/test-req-801-tracing-package.test.ts` |
| REQ-802 | Vitest | `src/core-api/tests/unit/test-req-802-event-trace.test.ts` for AC-1 and the `core-api` fake |
| REQ-802 | Vitest | `src/webhook-dispatcher/tests/unit/test-req-802-event-trace.test.ts` for AC-2 and AC-3 |
| REQ-803 | Vitest | `test-req-803-partner-services.test.ts` in the unit folder of each of the portal, receiver, BFF, and site |
| REQ-804 | Vitest | `src/tracing/tests/unit/test-req-804-log-correlation.test.ts` |
| REQ-805 | Playwright | `src/tracing/tests/system/req-805-system-trace-flow.spec.ts` |
| REQ-806 | Vitest | `src/tracing/tests/unit/test-req-806-mac-cloudwatch-check.test.ts` |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Read overhead with tracing on | p95 of 200 sequential `GET /api/v1/products/{id}` calls under 100 ms | The REQ-805 spec with a real collector (REQ-805 AC-2) |
| NFR-002 | Performance | Export delay | p95 under 5 s from reply end to sink arrival, over 20 product creates | The REQ-805 spec and the sink arrival times (REQ-805 AC-2) |
| NFR-003 | Security | No secret or payload value in a span | 0 sink spans hold a value from the secret list or an attribute outside the allowlist | The REQ-805 span scan (REQ-805 AC-3) and REQ-801 AC-2 |
| NFR-004 | Security | Log fields | Request lines gain `trace_id` and `span_id` only. With tracing off, line keys match today | REQ-804 AC-1 and AC-3 |
| NFR-005 | Reliability | Collector outage | 0 failed requests and 1 warning while the endpoint is down. `shutdown()` resolves within 2 s | REQ-801 AC-3 |
| NFR-006 | Scalability | Export batching | One batch per 500 ms per process by default, at most 512 spans a batch | A unit check of the processor settings in REQ-801 |
| NFR-007 | Security | AWS credentials | 0 AWS keys in the repo, CI, or agent use. Only the Mac guide exports to AWS | ADR-0028 and the REQ-806 guide test |

The design sets no availability target, so this plan sets none.

## API Summary

The run adds no HTTP route, so it needs no OpenAPI spec. It adds these integration contracts.

| Interface | Direction | Operation | Feature |
|-----------|-----------|-----------|---------|
| OTLP/HTTP `POST {OTEL_EXPORTER_OTLP_ENDPOINT}/v1/traces` | each service to the collector | OTLP JSON span export from the OTLP/HTTP exporter | REQ-801 |
| Collector `otlp_http` export `POST {TRACE_SINK_URL}/v1/traces` | collector to the test sink | OTLP JSON, with no compression | REQ-805 |
| EventBridge `PutEvents` entry `TraceHeader` | `core-api` to EventBridge | The publish span's X-Ray header | REQ-802 |
| SQS `ReceiveMessage` with `MessageSystemAttributeNames: ['AWSTraceHeader']` | dispatcher to SQS | Returns `Attributes.AWSTraceHeader` | REQ-802 |
| Collector `awsxray` exporter | collector to AWS X-Ray, shown in CloudWatch | `PutTraceSegments` with the Mac profile | REQ-806 |
| HTTP `traceparent` | between services over `fetch` | W3C trace context | REQ-801, REQ-803 |
| Sink `GET /_spans`, `DELETE /_spans`, `GET /_health` | test only | Lists and clears the recorded spans | REQ-805 |

## Data Model Summary

The run adds no data store and no data contract. Each process owns its spans until export.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Span | the process that started it, until export | trace id, span id, parent id, name, kind, allowlisted attributes, start and end time | Many per trace |
| Publish span | core-api | `event.type`, `event.id` | Child of the `POST` server span. Parent of the process span |
| Process span | webhook-dispatcher | `event.type`, `event.id` | Child of the publish span. Parent of the Svix client span |
| Receiver server span | partner-receiver | `event.id`, `event.type`, `svix.message.id` | Root of the delivery trace. Joins the event trace by `event.id` |
| Recorded sink span | the test sink | the OTLP JSON span and its arrival time | Read by the REQ-805 spec |

## Component Interactions

```mermaid
flowchart LR
    C[core-api] -->|PutEvents with TraceHeader| EB[EventBridge or fake]
    EB -->|SQS AWSTraceHeader| D[webhook-dispatcher]
    D -->|fetch, client span| S[Svix server]
    S -->|delivery, no trace header| R[partner-receiver]
    B[partner-bff] -->|fetch with traceparent| R
    P[partner-portal] -->|fetch, client span| S
    C & D & P & R & B & Site[partner-site] -->|OTLP/HTTP| O[ADOT collector]
    O -->|otlp_http JSON in CI| K[test sink]
    O -->|awsxray on the Mac| CW[CloudWatch]
```

## Pass signal paths

REQ-805 judges the export path by the Playwright exit code. Pass signal: exit 0.

| Path | Result | Criterion |
|------|--------|-----------|
| Collector, sink, and six services run, and every check holds | exit 0 | REQ-805 AC-1 to AC-3 |
| `TRACE_COLLECTOR_URL` unset | the config throws, exit non-zero | REQ-805 AC-3 |
| Collector not running | the spec starts its own collector container. If it does not answer within 60 s, exit non-zero | REQ-805 AC-1 |
| A service fails to start | the spec's `beforeAll` fails with the service output, exit non-zero | REQ-805 AC-1 |
| The CI collector step fails | the step fails before `System API tests`, so the job fails | REQ-805 AC-3 |

No launcher in the chain exits 0 when it cannot run the test.

## Test impact

The scan grepped `src/*/tests` for the changed names: `QueueMessage`, `ReceiveMessage`, `MessageSystemAttributeNames`, `PutEventsEntry`, `TraceHeader`, `RecordedEntry`, `_events`, `createOutbox`, `createConsumer`, and `server.ts`. It also grepped for `request completed`, `incoming request`, `mac-run-guide`, `ci.yml`, `build-and-test`, `OTEL_`, `trace_id`, `package-lock`, `product.yml`, `component.yml`, and the new ports. No path move, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | `src/core-api/tests/unit/test-req-003-eventbridge-publisher.test.ts` builds `PutEventsEntry` lists and checks entry `Detail`. `TraceHeader` stays optional, and tracing is off there | U2-event-trace |
| Public interface change | `src/webhook-dispatcher/tests/unit/test-req-302-sqs-consumer.test.ts` builds `QueueMessage` values and calls `createConsumer`. `traceHeader` stays optional | U2-event-trace |
| Schema or data shape change | `src/core-api/tests/system/support.ts` reads the fake's `GET /_events`. The recorded entry gains an optional `TraceHeader` only | U2-event-trace |
| Schema or data shape change | `src/webhook-dispatcher/tests/system/fake-aws.ts` is the fake U2 edits. A receive without attribute names returns no `Attributes`, as today | U2-event-trace |
| Public interface change | `src/core-api/tests/system/req-004-api-key-auth.spec.ts` spawns `src/core-api/src/server.ts` with no OTLP endpoint. Tracing stays off | U2-event-trace |
| Public interface change | `src/partner-receiver/tests/unit/test-req-501-receiver-settings-and-health.test.ts` spawns the receiver `server.ts`. Tracing stays off with no endpoint | U3-partner-services |
| Public interface change | `src/partner-site/tests/unit/test-req-601-site-settings-and-headers.test.ts` spawns the site `server.ts`. Tracing stays off with no endpoint | U3-partner-services |
| Output change | none found for `request completed`, `incoming request`, or `trace_id`. Request lines gain fields only with tracing on | U1-tracing-package |
| Output change | `src/partner-site/tests/unit/test-req-606-mac-site-check.test.ts` cuts the site section at the next level-2 heading. The new section must start with its own level-2 heading after it | U5-living-docs |
| Output change | `src/partner-portal/tests/unit/test-req-407-mac-portal-check.test.ts` and `src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts` read their own sections. The new section sits after them | U5-living-docs |
| New test file | none found. `src/tracing/vitest.config.ts` must include `tests/unit/**/*.test.ts`. The root `npm test` runs every workspace | U1-tracing-package |
| New test file | none found. Each existing `vitest.config.ts` already includes `tests/unit/**/*.test.ts`, so the new REQ-802 and REQ-803 files run | U2-event-trace |
| New test file | none found. `src/tracing/playwright.config.ts` must match `tests/system/**/*.spec.ts`. The root `npm run test:system` runs every workspace with a `test:system` script | U4-system-trace-flow |
| Workflow job or step edit | none found for `ci.yml` or `build-and-test` in the test folders | U4-system-trace-flow |

## Branch-point reads

Base: `origin/main` at `8b8c574`, read after `git fetch origin`. No source file differs between `origin/main` and this branch except `src/tracing/component.yml`.

| File | Commit read | Unit |
|------|-------------|------|
| src/tracing/package.json | new | U1-tracing-package |
| src/tracing/tsconfig.json | new | U1-tracing-package |
| src/tracing/vitest.config.ts | new | U1-tracing-package |
| src/tracing/src/index.ts | new | U1-tracing-package |
| src/tracing/src/settings.ts | new | U1-tracing-package |
| src/tracing/src/start.ts | new | U1-tracing-package |
| src/tracing/src/plugin.ts | new | U1-tracing-package |
| src/tracing/src/export-filter.ts | new | U1-tracing-package |
| src/tracing/src/xray-header.ts | new | U1-tracing-package |
| src/tracing/tests/unit/otlp-sink.ts | new | U1-tracing-package |
| src/tracing/tests/unit/test-req-801-tracing-package.test.ts | new | U1-tracing-package |
| src/tracing/tests/unit/test-req-804-log-correlation.test.ts | new | U1-tracing-package |
| src/core-api/package.json | 4fdcae2 | U1-tracing-package |
| src/webhook-dispatcher/package.json | 67185f2 | U1-tracing-package |
| src/partner-portal/package.json | 8b6018b | U1-tracing-package |
| src/partner-receiver/package.json | 6e946a1 | U1-tracing-package |
| src/partner-bff/package.json | 6e946a1 | U1-tracing-package |
| src/partner-site/package.json | e30a255 | U1-tracing-package |
| package-lock.json | e30a255 | U1-tracing-package |
| src/core-api/src/server.ts | 4fdcae2 | U2-event-trace |
| src/core-api/src/app.ts | 4fdcae2 | U2-event-trace |
| src/core-api/src/events/client.ts | 4fdcae2 | U2-event-trace |
| src/core-api/src/events/outbox.ts | 4fdcae2 | U2-event-trace |
| src/core-api/tests/system/fake-eventbridge.ts | 4fdcae2 | U2-event-trace |
| src/core-api/tests/unit/test-req-802-event-trace.test.ts | new | U2-event-trace |
| src/webhook-dispatcher/src/server.ts | 67185f2 | U2-event-trace |
| src/webhook-dispatcher/src/app.ts | 67185f2 | U2-event-trace |
| src/webhook-dispatcher/src/sqs-api.ts | 67185f2 | U2-event-trace |
| src/webhook-dispatcher/src/consumer.ts | 67185f2 | U2-event-trace |
| src/webhook-dispatcher/src/sender.ts | 67185f2 | U2-event-trace |
| src/webhook-dispatcher/tests/system/fake-aws.ts | 67185f2 | U2-event-trace |
| src/webhook-dispatcher/tests/unit/test-req-802-event-trace.test.ts | new | U2-event-trace |
| src/partner-portal/src/server.ts | 8b6018b | U3-partner-services |
| src/partner-portal/src/app.ts | 8b6018b | U3-partner-services |
| src/partner-receiver/src/server.ts | 6e946a1 | U3-partner-services |
| src/partner-receiver/src/app.ts | 6e946a1 | U3-partner-services |
| src/partner-bff/src/server.ts | 6e946a1 | U3-partner-services |
| src/partner-bff/src/app.ts | 6e946a1 | U3-partner-services |
| src/partner-site/src/server.ts | e30a255 | U3-partner-services |
| src/partner-site/src/app.ts | e30a255 | U3-partner-services |
| src/partner-portal/tests/unit/test-req-803-partner-services.test.ts | new | U3-partner-services |
| src/partner-receiver/tests/unit/test-req-803-partner-services.test.ts | new | U3-partner-services |
| src/partner-bff/tests/unit/test-req-803-partner-services.test.ts | new | U3-partner-services |
| src/partner-site/tests/unit/test-req-803-partner-services.test.ts | new | U3-partner-services |
| src/tracing/package.json | new | U4-system-trace-flow |
| src/tracing/playwright.config.ts | new | U4-system-trace-flow |
| src/tracing/collector/test.yaml | new | U4-system-trace-flow |
| src/tracing/collector/cloudwatch.yaml | new | U4-system-trace-flow |
| src/tracing/tests/system/trace-sink.ts | new | U4-system-trace-flow |
| src/tracing/tests/system/support.ts | new | U4-system-trace-flow |
| src/tracing/tests/system/req-805-system-trace-flow.spec.ts | new | U4-system-trace-flow |
| .github/workflows/ci.yml | 8b6018b | U4-system-trace-flow |
| src/tracing/component.yml | new on origin/main. P1 wrote it in e1e0c14 | U5-living-docs |
| src/tracing/docs/README.md | new | U5-living-docs |
| src/tracing/docs/purpose.md | new | U5-living-docs |
| src/tracing/docs/scope.md | new | U5-living-docs |
| src/tracing/docs/interface-contract.md | new | U5-living-docs |
| src/tracing/docs/dependencies.md | new | U5-living-docs |
| src/tracing/docs/risk.md | new | U5-living-docs |
| src/tracing/docs/quirks.md | new | U5-living-docs |
| src/tracing/docs/test-coverage.md | new | U5-living-docs |
| src/tracing/tests/unit/test-req-806-mac-cloudwatch-check.test.ts | new | U5-living-docs |
| src/core-api/component.yml | 4fdcae2 | U5-living-docs |
| src/core-api/docs/dependencies.md | 4fdcae2 | U5-living-docs |
| src/core-api/docs/interface-contract.md | 4fdcae2 | U5-living-docs |
| src/core-api/docs/test-coverage.md | 4fdcae2 | U5-living-docs |
| src/webhook-dispatcher/component.yml | 67185f2 | U5-living-docs |
| src/webhook-dispatcher/docs/README.md | 67185f2 | U5-living-docs |
| src/webhook-dispatcher/docs/dependencies.md | 67185f2 | U5-living-docs |
| src/webhook-dispatcher/docs/interface-contract.md | 67185f2 | U5-living-docs |
| src/webhook-dispatcher/docs/test-coverage.md | 67185f2 | U5-living-docs |
| src/partner-portal/component.yml | 8b6018b | U5-living-docs |
| src/partner-portal/docs/README.md | 8b6018b | U5-living-docs |
| src/partner-portal/docs/dependencies.md | 8b6018b | U5-living-docs |
| src/partner-portal/docs/interface-contract.md | 8b6018b | U5-living-docs |
| src/partner-portal/docs/test-coverage.md | 8b6018b | U5-living-docs |
| src/partner-receiver/component.yml | 6e946a1 | U5-living-docs |
| src/partner-receiver/docs/README.md | 6e946a1 | U5-living-docs |
| src/partner-receiver/docs/dependencies.md | 6e946a1 | U5-living-docs |
| src/partner-receiver/docs/interface-contract.md | 6e946a1 | U5-living-docs |
| src/partner-receiver/docs/test-coverage.md | 6e946a1 | U5-living-docs |
| src/partner-bff/component.yml | 6e946a1 | U5-living-docs |
| src/partner-bff/docs/README.md | 6e946a1 | U5-living-docs |
| src/partner-bff/docs/dependencies.md | 6e946a1 | U5-living-docs |
| src/partner-bff/docs/interface-contract.md | 6e946a1 | U5-living-docs |
| src/partner-bff/docs/test-coverage.md | 6e946a1 | U5-living-docs |
| src/partner-site/component.yml | e30a255 | U5-living-docs |
| src/partner-site/docs/README.md | e30a255 | U5-living-docs |
| src/partner-site/docs/dependencies.md | e30a255 | U5-living-docs |
| src/partner-site/docs/interface-contract.md | e30a255 | U5-living-docs |
| src/partner-site/docs/test-coverage.md | e30a255 | U5-living-docs |
| src/README.md | e30a255 | U5-living-docs |
| docs/mac-run-guide.md | e30a255 | U5-living-docs |
| docs/manifest/mac-run-guide.md.yml | e30a255 | U5-living-docs |
| docs/architecture-overview.md | e30a255 | U5-living-docs |
| docs/component-registry.md | e30a255 | U5-living-docs |
| docs/dependency-graph.md | e30a255 | U5-living-docs |
| product.yml | 8b8c574 | U5-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-tracing-package | none | src/tracing/package.json, src/tracing/tsconfig.json, src/tracing/vitest.config.ts, src/tracing/src/index.ts, src/tracing/src/settings.ts, src/tracing/src/start.ts, src/tracing/src/plugin.ts, src/tracing/src/export-filter.ts, src/tracing/src/xray-header.ts, src/tracing/tests/unit/otlp-sink.ts, src/tracing/tests/unit/test-req-801-tracing-package.test.ts, src/tracing/tests/unit/test-req-804-log-correlation.test.ts, src/core-api/package.json, src/webhook-dispatcher/package.json, src/partner-portal/package.json, src/partner-receiver/package.json, src/partner-bff/package.json, src/partner-site/package.json, package-lock.json | 1 | U2 and U3 import the package, and U1 writes all six service manifests and the lock file | package-lock.json |
| U2-event-trace | U1-tracing-package | src/core-api/src/server.ts, src/core-api/src/app.ts, src/core-api/src/events/client.ts, src/core-api/src/events/outbox.ts, src/core-api/tests/system/fake-eventbridge.ts, src/core-api/tests/unit/test-req-802-event-trace.test.ts, src/webhook-dispatcher/src/server.ts, src/webhook-dispatcher/src/app.ts, src/webhook-dispatcher/src/sqs-api.ts, src/webhook-dispatcher/src/consumer.ts, src/webhook-dispatcher/src/sender.ts, src/webhook-dispatcher/src/svix-api.ts, src/tracing/src/event-span.ts, src/tracing/src/index.ts, src/webhook-dispatcher/tests/system/fake-aws.ts, src/webhook-dispatcher/tests/unit/test-req-802-event-trace.test.ts | 2 | none | none |
| U3-partner-services | U1-tracing-package | src/partner-portal/src/server.ts, src/partner-portal/src/app.ts, src/partner-receiver/src/server.ts, src/partner-receiver/src/app.ts, src/partner-bff/src/server.ts, src/partner-bff/src/app.ts, src/partner-site/src/server.ts, src/partner-site/src/app.ts, src/partner-portal/tests/unit/test-req-803-partner-services.test.ts, src/partner-receiver/tests/unit/test-req-803-partner-services.test.ts, src/partner-bff/tests/unit/test-req-803-partner-services.test.ts, src/partner-site/tests/unit/test-req-803-partner-services.test.ts | 2 | none | none |
| U4-system-trace-flow | U2-event-trace, U3-partner-services | src/tracing/package.json, src/tracing/playwright.config.ts, src/tracing/collector/test.yaml, src/tracing/collector/cloudwatch.yaml, src/tracing/tests/system/trace-sink.ts, src/tracing/tests/system/support.ts, src/tracing/tests/system/req-805-system-trace-flow.spec.ts, .github/workflows/ci.yml | 3 | The system test drives all six traced services from U2 and U3, and U5 documents its result | port:3700-3705, port:4030, port:4318, port:4319 |
| U5-living-docs | U1-tracing-package, U2-event-trace, U3-partner-services, U4-system-trace-flow | src/tracing/component.yml, src/tracing/docs/README.md, src/tracing/docs/purpose.md, src/tracing/docs/scope.md, src/tracing/docs/interface-contract.md, src/tracing/docs/dependencies.md, src/tracing/docs/risk.md, src/tracing/docs/quirks.md, src/tracing/docs/test-coverage.md, src/tracing/tests/unit/test-req-806-mac-cloudwatch-check.test.ts, src/core-api/component.yml, src/core-api/docs/dependencies.md, src/core-api/docs/interface-contract.md, src/core-api/docs/test-coverage.md, src/webhook-dispatcher/component.yml, src/webhook-dispatcher/docs/README.md, src/webhook-dispatcher/docs/dependencies.md, src/webhook-dispatcher/docs/interface-contract.md, src/webhook-dispatcher/docs/test-coverage.md, src/partner-portal/component.yml, src/partner-portal/docs/README.md, src/partner-portal/docs/dependencies.md, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/test-coverage.md, src/partner-receiver/component.yml, src/partner-receiver/docs/README.md, src/partner-receiver/docs/dependencies.md, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/test-coverage.md, src/partner-bff/component.yml, src/partner-bff/docs/README.md, src/partner-bff/docs/dependencies.md, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/test-coverage.md, src/partner-site/component.yml, src/partner-site/docs/README.md, src/partner-site/docs/dependencies.md, src/partner-site/docs/interface-contract.md, src/partner-site/docs/test-coverage.md, src/README.md, docs/mac-run-guide.md, docs/manifest/mac-run-guide.md.yml, docs/architecture-overview.md, docs/component-registry.md, docs/dependency-graph.md, product.yml | 4 | The docs, guide test, and version bumps record what U1 to U4 built, including the collector configs | none |

## Unit notes

- U1: the package pins the 11 OpenTelemetry versions from ADR-0026 and declares `"version": "0.8.0"`. It exports `./src/index.ts`, as `api-events` does. U1 adds `@svix-webhooks-experiment/tracing` 0.8.0 to all six service manifests and updates the lock file once. So U2 and U3 share no write in batch 2.
- U1: `startTracing` takes an optional third argument with a span exporter for tests. The unit tests pass the `InMemorySpanExporter` from `@opentelemetry/sdk-trace`. `tests/unit/otlp-sink.ts` is a small OTLP/HTTP server for REQ-801 AC-2 and AC-3.
- U1: the package reads only the three `OTEL_` variables it names. It never reads an `AWS_` variable.
- U2: `PutEventsEntry` in `src/core-api/src/events/client.ts` gains an optional `TraceHeader`. The SDK client passes it through.
- U2: the sender gains a way to run each event's calls in a given context. The consumer passes each event's process span context.
- U2: the `core-api` fake has no queue, so it records the header only. The dispatcher fake does the copy to `AWSTraceHeader`.
- U2 (as built): `tracing` exports `startPublishSpan`, `startProcessSpan`, and `recordSvixMessageId` from `src/event-span.ts`, so no service imports `@opentelemetry/api` (ADR-0026).
- U2 (as built): `Sender.sendBatch` takes an optional scope that runs each event's calls in its process span. `SvixMessageApi.createMessage` resolves with the Svix message id, which the process span records as a `svix message created` event, one per application.
- U2 (as built): the dispatcher `buildApp` stays synchronous. It registers `tracingPlugin`, then its route inside a later plugin. `QueueApiSettings` gains an optional `credentials` test seam.
- U3: REQ-803 AC-3 runs the real BFF app against a Fastify receiver stand-in with `tracingPlugin`. REQ-805 AC-1 covers the real receiver.
- U3: the receiver sets its span attributes after the schema check, through `trace.getActiveSpan()`.
- U4: the CI step mounts `src/tracing/collector/test.yaml` read-only into the container and passes `--config`. The job env gains `TRACE_COLLECTOR_URL`. It never sets `OTEL_EXPORTER_OTLP_ENDPOINT` job-wide.
- U4: the spec starts the receiver after it reads the endpoint secret, as the REQ-506 receiver spec does. It may import helpers from `src/partner-receiver/tests/system/support.ts`.
- U5: `docs/mac-run-guide.md` gains a sixth check section. If `docs-check` flags its word limit, U5 raises the limit in its manifest and records the reason there.
- U5: each changed component's `component.yml` moves to 0.8.0, and `product.yml` gains the `tracing` row. The product version derives to 0.8.0 under `max-component-version`.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | EventBridge copies a `PutEvents` `TraceHeader` to the SQS `AWSTraceHeader` attribute | The dispatcher starts a new trace. `event.id` still joins the spans |
| A-002 | The `awsxray` exporter accepts span ids from the X-Ray id generator | CloudWatch drops the spans. The Mac check shows it |
| A-003 | Docker Hub serves the collector image to CI | CI pulls from ECR Public instead. ADR-0028 records the change |
| A-004 | The `awsxray` exporter turns `event.id` into the searchable annotation `event_id` | The Mac guide reads the id from segment metadata instead |
| A-005 | The undici instrumentation traces the `fetch` calls of the `svix` SDK | U2 wraps the Svix call in a manual client span and records the change |
| A-006 | The collector accepts an empty OTLP JSON body with 200, so CI can wait on it | The CI step waits on the receiver port with `curl` instead |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
