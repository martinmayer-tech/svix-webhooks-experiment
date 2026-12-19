---
title: "Requirement: REQ-806 - Mac CloudWatch check"
summary: "The Mac run guide lists the CloudWatch tracing check, with the awsxray collector config and a trace read across core-api and the dispatcher."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-806 - Mac CloudWatch check

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Source:** US-006
**Priority:** must-have

## User Story

As an operator, I run the CloudWatch check from the Mac guide, so that the AWS export gets checked.

## Functional Requirements

- `docs/mac-run-guide.md` gains a `CloudWatch tracing check` section after the `Partner site check`, and a row in its check table.
- The section holds the parts IAM actions, Set up, Run, Check, and Clean up, in that order. Each step that runs a command names its expected output.
- The IAM part lists `xray:PutTraceSegments` and `xray:PutTelemetryRecords` for the collector. It lists `xray:GetTraceSummaries` and `xray:BatchGetTraces` for the reader.
- `src/tracing/collector/cloudwatch.yaml` holds the `otlp` receiver on `0.0.0.0:4318` inside the container, the `batch` processor, and the `awsxray` exporter. The exporter reads its region from `AWS_REGION` and indexes `event.id` and `svix.message.id`.
- The guide runs `amazon/aws-otel-collector:v0.51.0` with that config. A published port reaches the container's own interface, not its loopback, so the receiver takes every interface in the container. The guide publishes port 4318 on `127.0.0.1` only. It passes `AWS_REGION` and keys for one profile through an env file, with no `~/.aws` mount.
- The set-up continues from the `Svix dispatch check`, which creates a real bus, rule, and queue. It adds `OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318` to `core-api` and the dispatcher. It then adds the partner services from the receiver and site checks.
- The run creates one product. The check reads the trace with `aws xray get-trace-summaries` filtered on `service("core-api")`, then reads its segments with `aws xray batch-get-traces`.
- The check also opens the trace in the CloudWatch console under X-Ray traces.
- The clean-up stops the collector and each process it started, and unsets each variable it set.
- No step writes an AWS key, token, or secret to a file in the repo. The collector reads credentials from the Mac profile only.
- `src/tracing/tests/unit/test-req-806-mac-cloudwatch-check.test.ts` reads the section. It follows `src/partner-site/tests/unit/test-req-606-mac-site-check.test.ts`.

## Acceptance Criteria

- [ ] AC-1: Guide section
  - Given `docs/mac-run-guide.md`
  - When a reader follows the CloudWatch tracing section
  - Then it holds IAM actions, set-up, run, check, and clean-up parts in that order, and each command step names its expected output
  - And no step writes a key, token, or secret to a file, and the check table lists the section
- [ ] AC-2: Collector config
  - Given the section and `src/tracing/collector/cloudwatch.yaml`
  - When a reader starts the collector from the guide
  - Then the command names image `amazon/aws-otel-collector:v0.51.0`, publishes `127.0.0.1:4318`, and hands over one profile through an env file, with no `~/.aws` mount
  - And the config holds the `awsxray` exporter with `region: ${env:AWS_REGION}`
- [ ] AC-3: CloudWatch trace
  - Given a real bus, rule, and queue from the Svix dispatch check, and the collector running
  - When the reader creates one product and runs the two `aws xray` commands
  - Then the guide states that one trace id holds `core-api` and `webhook-dispatcher` segments, and the receiver segment carries the same event id

## Dependencies

- REQ-801 to REQ-805.
- ADR-0028 for the collector and the credential rule. ADR-0013 for the real queue set-up.
