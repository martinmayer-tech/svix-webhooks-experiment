---
title: "Verification Report - 0000066-hosted-on-aws"
summary: "Six images ran the whole system, and the services counted callers behind a balancer."
---
# Verification Report - 0000066-hosted-on-aws

## What ran

- The agent built the images and started them by hand with TLS, a read-only file system, and no Linux capability.
- A small TLS proxy stood in for the balancer. It added the caller address with its port.
- The end-to-end spec ran the six services from their images against real Svix v1.105.0 and a fake AWS.
- The unit and system tests ran in a clean clone.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2501 AC-1 runs with plain Node | unit, live call | verified | Each bundle ran outside the repo and served its own contract and page |
| REQ-2501 AC-2 no secret or test file | unit | verified | The test lists each file of each folder. The source map holds no source text |
| REQ-2502 AC-1 no root, no shell | live run, system | verified | The process had user id 65532, and a write to `/app` gave `EROFS` |
| REQ-2502 AC-2 start and stop | live run, system | verified | A missing setting gave exit code 1 and its name. A stop took under 0.1 s with exit code 0 |
| REQ-2502 AC-3 health check | live run, system | verified | The check gave 0 on a healthy service and 1 on a port with no service |
| REQ-2503 AC-1 own limit | live call, unit, system | verified | The fourth wrong key gave 429 to one caller. Another caller got 200 |
| REQ-2503 AC-2 no forgery | live call, unit, system | verified | A forged address got 429 through the balancer and directly |
| REQ-2503 AC-3 bad value | live run, unit | verified | The start named the setting without its value and gave exit code 1 |
| REQ-2504 AC-1 whole system | system, page | verified | A product event went from `core-api` to the partner site through six containers |
| REQ-2504 AC-2 new container | system | verified | The waiting event arrived after a new `core-api` container took the outbox |

## More checks

- The bundled services sent server and client spans to a local trace sink.
- The bundled `core-api` took made-up credentials from a container credentials address and signed its call with them.
- A dispatcher that waited for a silent Svix stopped at once with exit code 0.

## Not verifiable

- A real AWS load balancer and Amazon ECS. This session uses no AWS account.
- An arm64 image. The session and CI run on amd64.
