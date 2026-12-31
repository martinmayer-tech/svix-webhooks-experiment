---
title: "Roadmap"
north-star: "plan/north-star.md"
---
# Roadmap

> The agent writes this file from `plan/north-star.md` and keeps it current. The human may read it, reorder rows, or drop rows at any time. The agent reads it again before each feature pick.

## Features

Status takes `planned`, `active`, `shipped`, or `dropped`. The agent picks the first `planned` row in order.

| Order | Feature id | Title | Outcome towards the north star | Status | PR |
|-------|-----------|-------|-------------------------------|--------|----|
| 1 | 0000018-walking-skeleton | Walking skeleton with products CRUD | `core-api` serves products CRUD from an OpenAPI contract with in-memory data, system API tests, and CI | shipped | [#3](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/3) |
| 2 | 0000019-core-api-catalogue-and-orders | Categories, customers, and orders | `core-api` becomes the complex CRUD API that partners use | shipped | [#4](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/4) |
| 3 | 0000020-eventbridge-api-events | API events on Amazon EventBridge | Each change publishes one of 11 event types, each with its own JSON schema, to EventBridge | shipped | [#5](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/5) |
| 4 | 0000021-svix-webhook-dispatch | Svix webhook dispatch from EventBridge | A dispatcher turns EventBridge events into Svix messages, with the 11 event types registered in Svix | shipped | [#6](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/6) |
| 5 | 0000022-partner-portal | Partner portal for endpoint registration | `partner-portal` registers endpoints with None, Bearer, API key, or Basic auth | shipped | [#7](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/7) |
| 6 | 0000023-partner-receiver-bff-site | Partner receiver and BFF | `partner-receiver` verifies and stores webhooks, and `partner-bff` serves them | shipped | [#8](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/8) |
| 7 | 0000041-partner-site | Partner site | `partner-site` shows the received webhooks from `partner-bff`, with Playwright tests | shipped | [#9](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/9) |
| 8 | 0000044-squash-merge-allow-rule | Squash merge allow rule | The agent merges each feature PR with no permission prompt, so the loop runs without a human gate | shipped | [#10](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/10) |
| 9 | 0000024-adot-cloudwatch-tracing | Tracing through ADOT to CloudWatch | Six services send OpenTelemetry traces through an ADOT collector to CloudWatch | shipped | [#11](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/11) |
| 10 | 0000025-end-to-end-proof | End-to-end proof and Mac run guide | Playwright drives the full flow, and `docs/mac-run-guide.md` lists every check left for the Mac | shipped | [#12](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/12) |
| 11 | 0000047-test-round-1 | Test-and-fix round 1 | Edge-case tests over every shipped component, with each bug fixed or filed. Moves tests added, bugs found, and bugs fixed (ADR-0016) | shipped | [#13](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/13) |
| 12 | 0000048-test-round-2 | Test-and-fix round 2 | Edge-case tests over every shipped component, with each bug fixed or filed. Moves tests added, bugs found, and bugs fixed (ADR-0016) | shipped | [#14](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/14) |
| 13 | 0000049-test-round-3 | Test-and-fix round 3 | Edge-case tests over every shipped component, with each bug fixed or filed. Moves tests added, bugs found, and bugs fixed (ADR-0016) | shipped | [#15](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/15) |
| 14 | 0000050-test-round-4 | Test-and-fix round 4 | Edge-case tests over every shipped component, with each bug fixed or filed. Moves tests added, bugs found, and bugs fixed (ADR-0016) | shipped | [#16](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/16) |
| 15 | 0000051-test-round-5 | Test-and-fix round 5 | Edge-case tests over every shipped component, with each bug fixed or filed. Moves tests added, bugs found, and bugs fixed (ADR-0016) | shipped | [#17](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/17) |
| 16 | 0000057-rate-limits | Rate limits on the public APIs | `core-api`, the portal, and the BFF answer 429 to a caller over its limit, so no caller can guess keys or fill memory without limit. Moves open medium findings (0000029, 0000040 S-002, 0000042 S-005) | shipped | [#19](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/19) |
| 17 | 0000058-bff-sign-in | BFF sign-in and host check | A partner signs in before the site shows any webhook, and the BFF refuses a foreign `Host`. Moves open medium findings (0000042 S-001) | shipped | [#20](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/20) |
| 18 | 0000059-tls | TLS on every reachable service | Each service takes a certificate, and refuses to listen beyond loopback without one. Moves open medium findings (0000040 S-001, 0000042 S-002, 0000054 S-008) | shipped | [#21](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/21) |
| 19 | 0000060-durable-outbox | Durable event outbox | `core-api` keeps each unsent event in a local file, so a crash loses none. No database joins the stack. Moves open medium findings (0000037) | shipped | [#22](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/22) |
| 20 | 0000061-dispatch-at-scale | Dispatch delay by partner count | The dispatch delay p95 stays under 2 s at a measured partner count, and the docs state that count. Moves the dispatch delay p95 (0000039) | shipped | [#23](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/23) |
| 21 | 0000062-portal-endpoint-safety | Portal endpoint safety | The portal refuses names that resolve to private addresses, marks a disabled endpoint, and never voids a token it could not replace. Moves open medium findings (0000053, 0000056, 0000040) | shipped | [#24](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/24) |
| 22 | 0000063-partner-data-isolation | Partner data isolation | Each customer and order belongs to one partner. Its events and API records reach that partner only | shipped | [#26](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/26) |
| 23 | 0000064-delivery-log-and-replay | Delivery log and replay | The portal shows each attempt and its response, with retry, replay from a date, and a test event | shipped | [#27](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/27) |
| 24 | 0000065-endpoint-control | Full endpoint control | A partner changes the URL and event types, rotates the signing secret, and turns an endpoint back on | shipped | [#28](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/28) |
| 25 | 0000066-hosted-on-aws | Production images | A plain Node build and one container image for every service. A trusted proxy address setting, so partners behind one load balancer do not share a rate limit | shipped | [#29](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/29) |
| 26 | 0000070-aws-infrastructure | AWS infrastructure as code | One template set runs every service, Svix, and the ADOT collector on AWS, and checks run on it with no AWS account. The deploy needs an AWS account from the human | shipped | [#30](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/30) |
| 27 | 0000067-operations | Operations | Alarms, dashboards, and a dead-letter queue with redrive. A caller cannot hide its request from tracing. Moves open medium findings (0000045) | shipped | [#31](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/31) |
| 28 | 0000068-partner-kit | Partner kit | A developer site, an event catalogue, and signature-check samples, so a partner receives a verified webhook within 15 minutes | shipped | [#32](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/32) |
| 29 | 0000069-failure-drills | Failure drills | Each service stops under load at 1,000 partners. No event is lost, and the docs state the capacity | shipped | [#33](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/33) |

## Change log

One line per change to the table after the first commit: `{ISO-8601 time}: {change} ({reason})`.

- 2026-12-07T22:34:22Z: roadmap written from the north star.
- 2026-12-07T22:35:01Z: 0000018-walking-skeleton set to active (first planned row).
- 2026-12-08T00:15:24Z: 0000018-walking-skeleton set to shipped (PR 3 squashed into main).
- 2026-12-08T00:15:48Z: 0000019-core-api-catalogue-and-orders set to active (first planned row).
- 2026-12-08T05:46:54Z: 0000019-core-api-catalogue-and-orders set to shipped (PR 4 squashed into main).
- 2026-12-08T05:47:08Z: 0000020-eventbridge-api-events set to active (first planned row).
- 2026-12-09T03:30:24Z: 0000020-eventbridge-api-events set to shipped (PR 5 squashed into main).
- 2026-12-09T03:30:38Z: 0000021-svix-webhook-dispatch set to active (first planned row).
- 2026-12-12T03:06:28Z: improvement rows follow row 8, each naming the metric it moves (the human's new goal, ADR-0012).
- 2026-12-12T03:35:12Z: 0000021-svix-webhook-dispatch set to shipped (PR 6 squashed into main).
- 2026-12-12T03:35:32Z: 0000022-partner-portal set to active (first planned row).
- 2026-12-12T09:30:00Z: five test-and-fix rows follow row 8, before any improvement row (the human's goal to test everything, ADR-0016).
- 2026-12-13T03:19:41Z: 0000022-partner-portal set to shipped (PR 7 squashed into main).
- 2026-12-13T03:20:05Z: 0000023-partner-receiver-bff-site set to active (first planned row).
- 2026-12-13T03:22:44Z: 0000023-partner-receiver-bff-site split. The site moves to new row 0000041-partner-site (row 6 came to 10 points against the 8-point budget).
- 2026-12-14T06:02:37Z: 0000023-partner-receiver-bff-site set to shipped (PR 8 squashed into main).
- 2026-12-15T03:15:25Z: 0000041-partner-site set to active (first planned row).
- 2026-12-15T22:26:16Z: 0000041-partner-site set to shipped (PR 9 squashed into main).
- 2026-12-16T21:12:37Z: 0000044-squash-merge-allow-rule added as row 8 (the human asked for an allow rule on the squash merge command).
- 2026-12-16T21:12:41Z: 0000044-squash-merge-allow-rule set to active (first planned row).
- 2026-12-19T05:41:53Z: 0000044-squash-merge-allow-rule set to shipped (PR 10 squashed into main).
- 2026-12-19T12:10:50Z: 0000024-adot-cloudwatch-tracing set to active (first planned row).
- 2026-12-19T13:52:45Z: 0000024-adot-cloudwatch-tracing set to shipped (PR 11 squashed into main).
- 2026-12-20T18:57:58Z: 0000025-end-to-end-proof set to active (first planned row).
- 2026-12-20T19:42:43Z: 0000047 to 0000051 added as rows 11 to 15, the five test-and-fix rounds after the roadmap rows (ADR-0016).
- 2026-12-20T19:54:09Z: 0000025-end-to-end-proof set to shipped (PR 12 squashed into main).
- 2026-12-21T03:52:47Z: 0000047-test-round-1 set to active (first planned row).
- 2026-12-21T04:58:33Z: 0000047-test-round-1 set to shipped (PR 13 squashed into main).
- 2026-12-24T11:43:05Z: 0000048-test-round-2 set to active (first planned row).
- 2026-12-24T12:39:58Z: 0000048-test-round-2 set to shipped (PR 14 squashed into main).
- 2026-12-25T02:10:34Z: 0000049-test-round-3 set to active (first planned row).
- 2026-12-25T03:07:10Z: 0000049-test-round-3 set to shipped (PR 15 squashed into main).
- 2026-12-25T08:58:35Z: 0000050-test-round-4 set to active (first planned row).
- 2026-12-25T10:09:02Z: 0000050-test-round-4 set to shipped (PR 16 squashed into main).
- 2026-12-26T19:10:31Z: 0000051-test-round-5 set to active (first planned row).
- 2026-12-26T20:19:19Z: 0000051-test-round-5 set to shipped (PR 17 squashed into main).
- 2026-12-27T21:05:03Z: 0000057 to 0000062 added as rows 16 to 21 (the human approved the goal of a first real partner, ADR-0044).
- 2026-12-27T21:05:04Z: 0000057-rate-limits set to active (first planned row).
- 2026-12-27T21:26:07Z: 0000057-rate-limits set to shipped (PR 19 squashed into main).
- 2026-12-27T21:26:07Z: 0000058-bff-sign-in set to active (first planned row).
- 2026-12-27T21:53:20Z: 0000058-bff-sign-in set to shipped (PR 20 squashed into main).
- 2026-12-27T21:53:27Z: 0000059-tls set to active (first planned row).
- 2026-12-27T22:20:43Z: 0000059-tls set to shipped (PR 21 squashed into main).
- 2026-12-27T22:20:49Z: 0000060-durable-outbox set to active (first planned row).
- 2026-12-27T22:55:12Z: 0000060-durable-outbox set to shipped (PR 22 squashed into main).
- 2026-12-27T22:55:25Z: 0000061-dispatch-at-scale set to active (first planned row).
- 2026-12-27T23:14:53Z: 0000061-dispatch-at-scale set to shipped (PR 23 squashed into main).
- 2026-12-27T23:15:02Z: 0000062-portal-endpoint-safety set to active (first planned row).
- 2026-12-27T23:42:26Z: 0000062-portal-endpoint-safety set to shipped (PR 24 squashed into main).
- 2026-12-31T06:37:54Z: 0000063 to 0000069 added as rows 22 to 28 (the human approved the goal of one hosted partner, ADR-0052).
- 2026-12-31T06:37:54Z: 0000063-partner-data-isolation set to active (first planned row).
- 2026-12-31T07:02:01Z: 0000063-partner-data-isolation set to shipped (PR 26 squashed into main).
- 2026-12-31T07:02:08Z: 0000064-delivery-log-and-replay set to active (first planned row).
- 2026-12-31T07:42:17Z: 0000064-delivery-log-and-replay set to shipped (PR 27 squashed into main).
- 2026-12-31T11:11:59Z: 0000065-endpoint-control set to active (first planned row).
- 2026-12-31T11:47:32Z: 0000065-endpoint-control set to shipped (PR 28 squashed into main).
- 2026-12-31T11:47:39Z: 0000066-hosted-on-aws set to active (first planned row).
- 2026-12-31T11:50:26Z: 0000066-hosted-on-aws split. The infrastructure code moves to new row 0000070-aws-infrastructure (the row came to about 16 points against the 8-point budget).
- 2026-12-31T12:17:26Z: 0000066-hosted-on-aws set to shipped (PR 29 squashed into main).
- 2026-12-31T12:17:32Z: 0000070-aws-infrastructure set to active (first planned row).
- 2026-12-31T13:16:43Z: 0000070-aws-infrastructure set to shipped (PR 30 squashed into main).
- 2026-12-31T13:16:47Z: 0000067-operations set to active (first planned row).
- 2026-12-31T14:00:51Z: 0000067-operations set to shipped (PR 31 squashed into main).
- 2026-12-31T14:00:57Z: 0000068-partner-kit set to active (first planned row).
- 2026-12-31T14:34:33Z: 0000068-partner-kit set to shipped (PR 32 squashed into main).
- 2026-12-31T14:34:39Z: 0000069-failure-drills set to active (first planned row).
- 2026-12-31T17:40:54Z: 0000069-failure-drills set to shipped (PR 33 squashed into main).
