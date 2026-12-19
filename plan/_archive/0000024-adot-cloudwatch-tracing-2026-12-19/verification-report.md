---
title: "Verification Report - 0000024-adot-cloudwatch-tracing"
summary: "Each acceptance criterion checked against running services, a real ADOT collector, and a span sink."
---
# Verification Report - 0000024-adot-cloudwatch-tracing

## What ran

- A node span sink on `127.0.0.1:4399` wrote each received span to a JSON file in the scratchpad.
- The `amazon/aws-otel-collector:v0.51.0` container ran `src/tracing/collector/test.yaml` on the host network. It forwarded spans to the sink.
- The services started with `npx tsx src/server.ts` under `env -i`, with only the settings each needs. No AWS value reached any process.
- `core-api` ran on ports 3790 and 3793. The dispatcher ran on 3794, fake AWS on 4091, and the local Svix server on 8071.
- `partner-receiver` ran on 3795 and 3798, `partner-bff` on 3796, and `partner-site` on 3797.
- The REQ-805 system spec ran in a clean clone with the collector on 4318 and its own sink on 4319.
- The agent stopped every process and the collector container after the checks.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-801 AC-1, REQ-803 AC-1 own `service.name`, off by default | HTTP API | verified | With the endpoint set, the sink held spans from `core-api`, `webhook-dispatcher`, `partner-site`, `partner-bff`, and `partner-receiver`. The system spec also found `partner-portal`. With the endpoint unset, `core-api` answered 200 and its log lines held no `trace_id` |
| REQ-801 AC-1 bad value names the variable | CLI | verified | `OTEL_EXPORTER_OTLP_ENDPOINT=ftp://user:pw@x` exited 1. The message named the variable and did not echo the user or password |
| REQ-801 AC-2 server span with the allowlist | HTTP API | verified | `POST /api/v1/products` gave 201 and span `POST /api/v1/products`. A missing product gave span `GET /api/v1/products/:id` with status 404. An unknown path with `?token=abc` gave span `GET` with no path or query |
| REQ-801 AC-3 collector down | HTTP API | verified | With the collector stopped, requests returned 200 in a few milliseconds. The log held one warning that spans drop until the collector answers. SIGTERM stopped `core-api` in about 500 ms |
| Brief AC-2, REQ-802 AC-1 to AC-3 one event trace | Side effects | verified | A product create gave trace `6b268868…`. It held the `core-api` server span, `publish product.created`, `process product.created`, and 9 Svix POST client spans with status 202. The publish and process spans carried the same `event.id` |
| Brief AC-3, REQ-803 AC-2 receiver event attributes | HTTP API | verified | A signed delivery to `POST /webhooks` returned 204. Its span carried `event.id`, `event.type`, and `svix.message.id`. Deliveries that returned 400 or 401 carried no event attribute |
| Brief AC-3, REQ-803 AC-3 BFF read and receiver call | HTTP API | verified | `GET /v1/webhooks` on the BFF and `GET /v1/events` on the receiver shared trace id `6b2688bbef6faa792948972d369771e1` |
| Brief AC-4, REQ-804 AC-1 to AC-3 log ids | Side effects | verified | Request and route log lines from `core-api` and `partner-receiver` carried `trace_id` and `span_id`. With tracing off, lines kept their earlier shape |
| Brief AC-5, REQ-805 AC-1 six services through a real collector | CLI | verified | The REQ-805 spec ran in a clean clone and passed. It started the collector image and found all six service names in its sink |
| Brief AC-6, REQ-805 AC-2 targets hold | CLI | verified | The spec measured read p95 at 2.8 to 3.6 ms and export delay p95 at 276 to 345 ms. Both sit inside the SLO targets |
| Brief AC-6, REQ-805 AC-3 no credential or body in a span | Side effects | verified | A scan of the sink file found 0 matches for the signing secret, the read token, the API key, and the product name |
| Brief AC-7, REQ-806 AC-1 and AC-2 guide section and config | Side effects | verified | `docs/mac-run-guide.md` holds the CloudWatch tracing check. `src/tracing/collector/cloudwatch.yaml` uses the `awsxray` exporter and binds `0.0.0.0:4318` |
| REQ-806 AC-3 trace shows in CloudWatch | Not run | not-verifiable | It needs an AWS account and live credentials. The session must not use the AWS values it holds |

## Not verifiable

- REQ-806 AC-3: a trace in the CloudWatch console. The Mac run guide leaves this step to the human.
