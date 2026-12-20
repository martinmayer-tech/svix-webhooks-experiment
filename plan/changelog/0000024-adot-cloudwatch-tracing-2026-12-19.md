# Changelog (0000024-adot-cloudwatch-tracing, 19 DEC 2026)

**Feature:** ADOT and CloudWatch tracing
**Version:** 0.8.0
**PR:** [#11](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/11). The north-star skill sets the link in its post-merge commit

## What changed

- A new workspace, `src/tracing`, wraps the OpenTelemetry SDK. Services import only this package (ADR-0026).
- Tracing starts only when the environment holds `OTEL_EXPORTER_OTLP_ENDPOINT`. Without it, each service starts as before.
- All six services register `tracingPlugin`. Each server span takes the name `{method} {route}` and keeps an attribute allowlist. Request log lines carry `trace_id` and `span_id`.
- `core-api` opens a publish span and sets the PutEvents `TraceHeader`. The dispatcher reads `AWSTraceHeader` from SQS and opens its process span in the same trace (ADR-0027).
- The receiver span carries `event.id` and `svix.message.id`. The process span records each Svix message id, so a reader can join the two traces.
- Two collector configs ship in `src/tracing/collector`. `test.yaml` sends OTLP JSON to a sink. `cloudwatch.yaml` sends to AWS X-Ray (ADR-0028).
- A system spec sends spans from all six services through a real ADOT collector, and CI starts that collector.
- `docs/mac-run-guide.md` gains a CloudWatch tracing check.
- New dependencies: 11 exact-pinned OpenTelemetry packages, all in `src/tracing`.

## Why

The north star asks for an end-to-end proof that a platform team can observe. This row lets one trace follow an event from the API, through EventBridge and SQS, to the Svix call. The receiver then joins it by event id. Row 10 runs the end-to-end proof on top of it.

## Deviations

- The OTLP exporter sends JSON, not protobuf. Each export gives up after 1 s, and a second start throws.
- The tracing package gained `event-span.ts`, `recordDeliveryAttributes`, and a `./testing` export. No service imports an OpenTelemetry package of its own.
- Each `buildApp` stays synchronous. It registers `tracingPlugin`, then declares its routes in a later plugin.
- The REQ-805 spec starts its own sink, fake AWS, services, and collector, so no child inherits an AWS value.
- The collector exporter is `otlp_http`, because v0.51.0 marks `otlphttp` as deprecated.
- `cloudwatch.yaml` listens on `0.0.0.0` inside its container. The guide publishes the port on `127.0.0.1` only.
- The collector image comes from Docker Hub, because ECR Public refused the pull with a data limit.
- In P3, the guide stopped mounting `~/.aws`. It passes keys for one profile through an env file. Every collector run pins the image by digest.

## Validation results

- Clean clone of `HEAD`: lint, type check, 572 unit tests, and 69 system tests pass.
- P3 verified each criterion against running services, a real ADOT collector, and a local Svix server. REQ-806 AC-3 is not verifiable here, because it needs live AWS credentials.
- Read p95 measured 2.8 to 3.6 ms with tracing on. Export delay p95 measured 276 to 345 ms.
- A scan of exported spans found no secret, token, or payload value.
- Security: no critical or high finding. Backlog entry 0000045 holds the open medium and low findings for production.

## Skipped phases

None
