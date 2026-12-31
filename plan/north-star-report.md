---
title: "North Star Report"
summary: "What the agent built towards the north star, and what remains open."
---
# North Star Report

**Achieved:** 2026-12-31T16:41:28Z. The first goal ended at 2026-12-26T20:20:04Z, and the second at 2026-12-27T23:42:52Z
**North star:** `plan/north-star.md`

## Summary

`main` holds a system that one real partner can use on a hosted AWS service. The deploy itself waits for an AWS account from the human.

- A partner sees its own data only. It finds, repairs, and replays a failed delivery in the portal with no help.
- A developer page and four sample receivers took a fresh agent to a verified webhook in 43 seconds.
- Three CloudFormation templates describe the system. The same containers pass their tests on a local Docker daemon.
- Alarms email the operator, and a guide holds the repair for each one.
- A drill stopped each part under load. Every accepted write reached all 1,000 partners.
- With the processor share of the template, 1,000 partners take one product or category event every 5 seconds.

No check has run in an AWS account.

## Shipped features

| Order | Feature id | Title | PR | Version |
|-------|-----------|-------|----|---------|
| 1 | 0000018-walking-skeleton | Walking skeleton with products CRUD | [#3](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/3) | 0.1.0 |
| 2 | 0000019-core-api-catalogue-and-orders | Categories, customers, and orders | [#4](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/4) | 0.2.0 |
| 3 | 0000020-eventbridge-api-events | API events on Amazon EventBridge | [#5](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/5) | 0.3.0 |
| 4 | 0000021-svix-webhook-dispatch | Svix webhook dispatch from EventBridge | [#6](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/6) | 0.4.0 |
| 5 | 0000022-partner-portal | Partner portal for endpoint registration | [#7](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/7) | 0.5.0 |
| 6 | 0000023-partner-receiver-bff-site | Partner receiver and BFF | [#8](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/8) | 0.6.0 |
| 7 | 0000041-partner-site | Partner site | [#9](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/9) | 0.7.0 |
| 8 | 0000044-squash-merge-allow-rule | Squash merge allow rule | [#10](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/10) | 0.7.0 |
| 9 | 0000024-adot-cloudwatch-tracing | Tracing through ADOT to CloudWatch | [#11](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/11) | 0.8.0 |
| 10 | 0000025-end-to-end-proof | End-to-end proof and Mac run guide | [#12](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/12) | 0.9.0 |
| 11 | 0000047-test-round-1 | Test-and-fix round 1 | [#13](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/13) | 0.10.0 |
| 12 | 0000048-test-round-2 | Test-and-fix round 2 | [#14](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/14) | 0.11.0 |
| 13 | 0000049-test-round-3 | Test-and-fix round 3 | [#15](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/15) | 0.12.0 |
| 14 | 0000050-test-round-4 | Test-and-fix round 4 | [#16](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/16) | 0.13.0 |
| 15 | 0000051-test-round-5 | Test-and-fix round 5 | [#17](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/17) | 0.14.0 |
| 16 | 0000057-rate-limits | Rate limits on the public APIs | [#19](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/19) | 0.15.0 |
| 17 | 0000058-bff-sign-in | BFF sign-in and host check | [#20](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/20) | 0.16.0 |
| 18 | 0000059-tls | TLS on every reachable service | [#21](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/21) | 0.17.0 |
| 19 | 0000060-durable-outbox | Durable event outbox | [#22](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/22) | 0.18.0 |
| 20 | 0000061-dispatch-at-scale | Dispatch delay by partner count | [#23](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/23) | 0.19.0 |
| 21 | 0000062-portal-endpoint-safety | Portal endpoint safety | [#24](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/24) | 0.20.0 |
| 22 | 0000063-partner-data-isolation | Partner data isolation | [#26](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/26) | 0.21.0 |
| 23 | 0000064-delivery-log-and-replay | Delivery log and replay | [#27](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/27) | 0.22.0 |
| 24 | 0000065-endpoint-control | Full endpoint control | [#28](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/28) | 0.23.0 |
| 25 | 0000066-hosted-on-aws | Production images | [#29](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/29) | 0.24.0 |
| 26 | 0000070-aws-infrastructure | AWS infrastructure as code | [#30](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/30) | 0.25.0 |
| 27 | 0000067-operations | Operations | [#31](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/31) | 0.26.0 |
| 28 | 0000068-partner-kit | Partner kit | [#32](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/32) | 0.27.0 |
| 29 | 0000069-failure-drills | Failure drills | [#33](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/33) | 0.28.0 |

## Speed

- All goals, since 2026-12-07: 570.1 hours from goal to merge across 29 runs. The active time was 21.5 hours, and Ship took 13%.
- The last goal, since 2026-12-31: 10.0 hours from goal to merge across 8 runs. The active time was 6.5 hours, and Ship took 12%.
- The script ran before the last merge.

## Decisions

| ADR | Title | Decided by |
|-----|-------|-----------|
| ADR-0001 | Roadmap split for the Svix partner webhooks proof | agent |
| ADR-0002 | TypeScript, Fastify, and npm workspaces | agent |
| ADR-0003 | Contract-first routes from openapi.yaml | agent |
| ADR-0004 | core-api owns its data in memory | agent |
| ADR-0005 | API key auth for core-api | agent |
| ADR-0006 | Support libraries and version holds | agent |
| ADR-0007 | Orders snapshot prices and follow a status machine | agent |
| ADR-0008 | core-api checks references and refuses orphaning deletes | agent |
| ADR-0009 | Event schemas live in a shared api-events package | agent |
| ADR-0010 | core-api owns an in-memory outbox with at-least-once delivery | agent |
| ADR-0011 | Publish with the AWS SDK EventBridge client behind a settings switch | agent |
| ADR-0012 | Measure every feature on one scoreboard and add improvement rows | agent |
| ADR-0013 | Carry events from EventBridge to the dispatcher through an SQS queue | agent |
| ADR-0014 | One Svix application per partner, with fan-out and eventId idempotency | agent |
| ADR-0015 | Use the svix SDK 2.11.2 against Svix server v1.105.0 on PostgreSQL 16 | agent |
| ADR-0016 | Run five test-and-fix rounds after roadmap row 8 | agent |
| ADR-0017 | Partner tokens hashed in Svix application metadata | agent |
| ADR-0018 | Endpoint auth as Svix endpoint headers | agent |
| ADR-0019 | Run Svix on the CI host network with a loopback allowlist | agent |
| ADR-0020 | One receiver and one BFF process per partner | agent |
| ADR-0021 | The receiver owns received events in a capped memory store | agent |
| ADR-0022 | Receiver check order, 204 for repeats, and 401 with no detail | agent |
| ADR-0023 | BFF without user sign-in, bound to loopback with one CORS origin | agent |
| ADR-0024 | Static site page with direct cross-origin BFF calls | agent |
| ADR-0025 | Allow rule for the agent squash merge | agent |
| ADR-0026 | OpenTelemetry JS SDK in a shared tracing package | agent |
| ADR-0027 | Trace propagation through EventBridge, SQS, and Svix | agent |
| ADR-0028 | ADOT collector from Docker Hub, with export to AWS on the Mac only | agent |
| ADR-0029 | A test-only end-to-end workspace that starts every service as a child process | agent |
| ADR-0030 | core-api fits odd input to its contract at the boundary | agent |
| ADR-0031 | Receiver id check after the signature, and the BFF cursor rule | agent |
| ADR-0032 | Framework errors in each service envelope, and the dispatcher adopts the core-api envelope | agent |
| ADR-0033 | The portal refuses private endpoint hosts unless PORTAL_ALLOW_HTTP is on | agent |
| ADR-0034 | core-api reads page numbers as decimal digits and drops an oversized event at once | agent |
| ADR-0035 | core-api event order and event time | agent |
| ADR-0036 | The portal undoes half-done Svix changes and refuses the header names Svix refuses | agent |
| ADR-0037 | Receiver secret and timestamp checks, and the BFF URL and summary rules | agent |
| ADR-0038 | Bounded Svix calls with no SDK retries | agent |
| ADR-0039 | Raw HTTP client errors in each service envelope | agent |
| ADR-0040 | core-api body charset and settings rules | agent |
| ADR-0041 | Bounded SQS calls and one stop rule for every service | agent |
| ADR-0042 | The portal clears a create whose reply it never got | agent |
| ADR-0043 | The round 3 and 4 input rules reach every service | agent |
| ADR-0044 | Split the first real partner goal into six rows | agent |
| ADR-0045 | Rate limits in memory, with one small limiter per service | agent |
| ADR-0046 | One sign-in token per BFF, held in page memory, and a host allowlist | agent |
| ADR-0047 | TLS in each service, and no clear text beyond loopback | agent |
| ADR-0048 | core-api keeps its outbox in a local file | agent |
| ADR-0049 | 32 Svix calls in flight, and a measured partner count | agent |
| ADR-0050 | The portal looks each host name up, and private hosts have their own switch | agent |
| ADR-0051 | A token reissue takes two writes | agent |
| ADR-0052 | Split the hosted partner goal into seven rows | agent |
| ADR-0053 | Each customer and order has one partner, and its events go there only | agent |
| ADR-0054 | A partner key reaches the records of one partner | agent |
| ADR-0055 | Partners read and repeat their deliveries through the portal | agent |
| ADR-0056 | A test event is the example of its event schema | agent |
| ADR-0057 | A new endpoint URL needs its auth again, and a turn-on checks the endpoint first | agent |
| ADR-0058 | Svix makes each new signing secret, and the old one signs for 24 hours more | agent |
| ADR-0059 | One bundle and one image for each service | agent |
| ADR-0060 | A service believes X-Forwarded-For only from a listed proxy | agent |
| ADR-0061 | Three CloudFormation templates run the system on AWS Fargate | agent |
| ADR-0062 | A task makes its own certificate when it starts | agent |
| ADR-0063 | Svix keeps its queue in Valkey on AWS | agent |
| ADR-0064 | A service trusts the trace of a caller on its own host only | agent |
| ADR-0065 | Alarms read AWS metrics and the log lines of the services | agent |
| ADR-0066 | The portal serves one public developer page, made from the event schemas | agent |
| ADR-0067 | The sample receivers use no package | agent |
| ADR-0068 | A conflict is no proof of delivery | agent |
| ADR-0069 | The bus keeps an archive of 14 days | agent |
| ADR-0070 | Svix opens at most 50 database connections | agent |

## Stops

| Feature id | Stop | Resolution |
|-----------|------|-----------|
| 0000018-walking-skeleton | The build-log check failed on the P2 start time | The human declined a pack fix in this repo and waited for the fix in the pack |
| 0000020-eventbridge-api-events | The build-log check counted a pack commit as P2 work | The human let the ship go on. Backlog 0000038 holds the fix |

## Not verified

- No check has run in an AWS account. That covers the deploy, EventBridge, SQS, the archive, CloudWatch, the alarms, and the emails. The cloud suite uses local stand-ins for AWS.
- The capacity numbers come from a cloud machine, not from AWS.
- No check has run on macOS, in Docker Desktop, or in Safari.
- No one has run the quick start of the partner kit over a real tunnel.
- `docs/mac-run-guide.md` holds the checks for the Mac and for AWS.

## Open items

- 0000042 (medium): Harden the partner receiver and BFF before production.
- 0000054 (medium): Close the round 3 open findings.
- 0000071 (medium): Write and prove the database restore.
- 0000038 (low): The P2 start check counts out-of-phase pack update commits.
- 0000043 (low): Harden the partner site before production.
- 0000046 (low): Harden the end-to-end suite.
- 0000056 (low): Close the round 5 open findings.
