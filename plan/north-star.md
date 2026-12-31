---
title: "North Star"
status: "active"
speed: "standard"
---
# North Star

> The human writes this file. A few loose lines are enough. The agent plans, builds, and merges features towards it without a human gate. The agent stops only for a real risk or a north-star conflict.

## Goal

Prove Svix as a solution for working with partners to register their webhook callbacks from our API events. Use AWS services in place of the earlier Kafka and local OpenTelemetry choices.

| What the north star asks for | Expected shape |
|------------------------------|----------------|
| A complex CRUD OpenAPI that partners would use | `core-api`, with products, categories, customers, and orders |
| A portal where partners register endpoints, with auth options for each endpoint | `partner-portal`, with None, Bearer, API key, and Basic options |
| Each webhook has its own payload shape | 11 event types, each with its own schema |
| A BFF service, a website, and a receiving API for each partner | `partner-receiver`, `partner-bff`, and `partner-site` |
| One observability system that works with OpenTelemetry | AWS Distro for OpenTelemetry (ADOT) collector exporting to Amazon CloudWatch, with traces from six services |
| An event bus that carries the API events that become webhooks | Amazon EventBridge, in place of Kafka |

Continually improve the solution. Measure as you go. (The human, 2026-12-12.)

Test everything and explore edge cases for bugs. Loop until it's perfect. (The human, 2026-12-12. Rows 5 to 8 ship first, then a fixed count of test rounds. See ADR-0016.)

Make it ready for a first real partner: rate limits, TLS, BFF sign-in, a durable outbox, and dispatch delay by partner count. (The agent proposed this in the final report. The human approved it on 2026-12-27. See ADR-0044.)

One real partner runs on a hosted AWS service, sees only its own data, and can find and fix a failed delivery alone. (The agent proposed this. The human approved it on 2026-12-31. See ADR-0052.)

## Next goals

None.

## Limits

- No databases besides the one Svix needs. Data can be faked or held in memory.
- Use Amazon EventBridge, not Kafka, for the API events that become webhooks.
- Use ADOT and Amazon CloudWatch, not a local OpenTelemetry back end such as OpenObserve.

## Quality bar

- System API tests throughout.
- Playwright tests for everything that can run end to end.
- The checks that cannot run in the cloud run later on the Mac. `docs/mac-run-guide.md` lists them.

## Status

`status` in the front matter takes `active` or `achieved`. The agent sets `achieved` when the roadmap holds no planned feature. Set it back to `active`, and extend the goal, to restart the loop.

`speed` takes `standard` or `fast`. A missing or unknown value counts as `standard`.
