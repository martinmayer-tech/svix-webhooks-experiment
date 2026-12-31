# Design - 0000070-aws-infrastructure

## Feature
- Problem: an operator has six images and no description of how to run them on AWS.
- Adoption mode: standard-iterative. Signal: ten components in `src/` beside the archives.
- Feature ID: 0000070-aws-infrastructure
- Version: 0.25.0, a minor bump from 0.24.0. Each changed component moves to 0.25.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I create the whole system from templates, so that no step in a console can go wrong.
  - US-002: As an operator, I start each image with no certificate file of my own, so that the load balancer reaches it over TLS.
  - US-003: As an operator, I see the containers that the templates describe carry an event, so that a wrong setting shows before the deploy.
  - US-004: As an operator, I follow one guide from an empty account to a delivered webhook and back to an empty account.
- Acceptance criteria confirmed: 3 (AC-1 to AC-3 in `feature-brief.md`)
- Constraints: no AWS call from CI or this session. No database besides the one that Svix needs.
- Integrations: Amazon ECS, EventBridge, SQS, RDS, ElastiCache, EFS, Route 53, X-Ray, and CloudWatch Logs.

## Architecture Layer
- Latency target: no change.
- Availability target: one task of each kind. A deploy stops the old task before it starts the new one.
- Scalability target: one partner stack for each partner.
- Security: only the load balancer takes calls from the internet. Each task has its own role with the fewest actions. Secrets sit in AWS Secrets Manager.
- Data privacy: storage and connections use encryption. The trial uses made-up data.
- Observability: a collector in each task sends traces to AWS X-Ray, which CloudWatch shows. Logs go to CloudWatch Logs for 30 days.
- Cost boundary: the smallest sizes and no NAT gateway.

## Engineering Layer
- Stack: CloudFormation in YAML, TypeScript on Node 22, Vitest, Playwright, and `cfn-lint`. Database: PostgreSQL 16 for Svix only. No ORM. IaC: cloudformation. Build target: aws.
- `registry.yaml` holds one image repository for each service.
- `system.yaml` holds the network, the load balancer, the bus, the queue, the Svix stores, and two tasks. The hub task runs Svix, the dispatcher, the portal, and the collector. The API task runs `core-api` and the collector.
- `partner.yaml` holds one task for one partner, with the receiver, the BFF, the site, and the collector. It comes last, because the receiver needs a signing secret.
- Each task starts with a container that writes a self-signed certificate to a task volume. The balancer calls the containers over TLS and does not check it.
- `core-api` keeps the outbox on Amazon EFS and its guard socket on the task volume.
- The proof reads the task definitions from the templates and runs them in Docker. Stand-ins take the names of the AWS services.
- Data ownership: `core-api` owns the outbox. Svix owns PostgreSQL and Valkey.
- Dependency order: the start of the images, then the templates, then the proof, then the guide and docs.

## Component Paths
- src/aws-hosting/
- src/service-images/
- src/core-api/
- src/end-to-end/
- docs/
- product.yml
- package.json
- package-lock.json
- .github/workflows/ci.yml
- .gitignore
- eslint.config.mjs

## Scope
- In:
  - The four stories above.
- Out: a deploy to AWS, and more than one container of `core-api` or the portal.
- Deferred: alarms, dashboards, and a redrive step, which row 27 holds.

## Assumptions
- The human has a public domain in Amazon Route 53. Impact if wrong: the certificate step needs other records.

## Risks
- AWS refuses something that `cfn-lint` accepts. Likelihood medium, impact medium. The guide deploys one stack at a time, and CloudFormation goes back on a fault.
- The local run differs from Fargate. Likelihood medium, impact medium. The docs list each difference.

## Dependencies
- Upstream: the images (ADR-0059), the trusted proxy (ADR-0060), TLS (ADR-0047), and the outbox (ADR-0048).
- Downstream: row 27 adds alarms to these templates.
- Approved dependencies: `cfn-lint` 1.64.0 as a check tool, outside every image.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2601 - hosted-start | ravintio-implement | One small tool and one setting |
| REQ-2602 - templates | ravintio-implement | Three templates and their unit tests |
| REQ-2603 - local-proof | ravintio-implement | One system spec |
| REQ-2604 - deploy-guide | ravintio-implement | One guide and one secret maker |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 31 Dec 2026 @ 12:23 PM UTC
