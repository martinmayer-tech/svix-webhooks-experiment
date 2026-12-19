---
title: "ADR 0028: ADOT collector from Docker Hub, with export to AWS on the Mac only"
summary: "The ADOT Collector v0.51.0 runs from Docker Hub with two configs in src/tracing/collector/. CI and the cloud session export to a test sink. Only the Mac guide exports to CloudWatch, with the Mac's own AWS profile."
status: "proposed"
component: "tracing"
version: "0.8.0"
---
# ADR-0028 - ADOT collector from Docker Hub, with export to AWS on the Mac only

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Component:** tracing
**Decided by:** agent
**File:** `docs/adr/0028-adot-collector-and-credential-boundary.md`
**Date:** 2026-12-19T12:26:49Z

## Context

The north star asks for ADOT exporting to Amazon CloudWatch. ADR-0001 held tracing back because the cloud session lacks AWS access. The session holds 3 AWS credential variables, and CLAUDE.md hard limit 6 forbids their use. ECR Public refused the collector pull with a data limit. Docker Hub `amazon/aws-otel-collector` served v0.51.0, with the `otlp` receiver and the `otlphttp` and `awsxray` exporters. ADR-0019 runs Svix on the CI host network.

## Decision

- The collector image is `amazon/aws-otel-collector:v0.51.0` from Docker Hub. The guide, CI, and the system test pin it by tag and digest (P3 S-002 and S-003).
- `src/tracing/collector/cloudwatch.yaml` holds the `otlp` receiver on `0.0.0.0:4318`, `batch`, and the `awsxray` exporter. A published Docker port reaches the container's own interface, not its loopback. The Mac guide publishes the port on `127.0.0.1` only, so nothing beyond the Mac reaches it. The region comes from `AWS_REGION`. It indexes `event.id` and `svix.message.id`.
- `src/tracing/collector/test.yaml` holds the same receiver and `batch`. Its `otlp_http` exporter sends JSON with no compression to `${env:TRACE_SINK_URL}`. v0.51.0 logs `"otlphttp" alias is deprecated; use "otlp_http" instead` for the old name, so the configs use `otlp_http`.
- CI runs the collector with `test.yaml` on the host network, as ADR-0019 does for Svix. The REQ-805 system test reads the sink.
- The cloud session and CI never send to AWS. No config, script, or workflow reads an AWS key.
- The agent never uses the session's AWS variables.
- Only the Mac guide runs `cloudwatch.yaml`. The collector gets keys for one Mac profile through an env file from `aws configure export-credentials`. It mounts no `~/.aws` folder, so it sees no other profile (P3 S-002).

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| ECR Public image | AWS's own registry | Refused the pull with `Data limit exceeded` | Not reachable now. Kept as the fallback |
| Upstream `otel/opentelemetry-collector-contrib` | Wider exporter set | Not ADOT. The north star names ADOT | Breaks the north star |
| Export to CloudWatch from CI with stored keys | Proves AWS export in every run | Needs an AWS key in the repo or CI. Breaks hard limit 6 | Breaks a hard limit |
| `debug` or `file` exporter for the test | No sink process | Output lands in container logs or a volume, which the spec reads less directly | An HTTP sink gives the spec arrival times |
| Docker Hub image, sink in CI, CloudWatch on the Mac | Real collector path in CI with no credential | CloudWatch export runs only when a human runs the Mac check | Chosen |

## Affected Components

| Component | Impact |
|-----------|--------|
| tracing | Holds both collector configs and the system test |
| CI workflow | Gains one step that runs the collector container |
| docs | The Mac guide gains the CloudWatch tracing check |

## Consequences

**Positive:**
- CI proves the real collector path on every pull request.
- No AWS credential enters the repo, CI, or the agent's context.

**Negative:**
- CloudWatch export stays unproven until the Mac check runs.
- The CI job pulls one more image, which adds time and a pull-limit exposure.

**Risks:**
- Docker Hub may rate-limit the CI pull. The step then pulls from ECR Public and records the change here.

## Related ADRs

- ADR-0001 - depends-on
- ADR-0019 - extends
- ADR-0026 - related-to
- ADR-0027 - related-to
