# Design - 0000067-operations

## Feature
- Problem: an operator of the hosted system hears nothing when it fails, and has no way to send stuck events back.
- Adoption mode: standard-iterative. Signal: eleven components in `src/` beside the archives.
- Feature ID: 0000067-operations
- Version: 0.26.0, a minor bump from 0.25.0. Each changed component moves to 0.26.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I get an email when events stop, get lost, or wait too long, so that I act before the partner asks.
  - US-002: As an operator, I see the health of the whole system on one page, so that I find the faulty part.
  - US-003: As an operator, I send stuck events back once the fault is gone, so that the partner gets each one.
  - US-004: As an operator, I see each request in tracing, whatever its caller sends, so that nobody can hide.
- Acceptance criteria confirmed: 3 (AC-1 to AC-3 in `feature-brief.md`)
- Constraints: Amazon CloudWatch only. No AWS call from CI or this session.
- Integrations: Amazon CloudWatch, Amazon SNS, Amazon SQS, and AWS X-Ray.

## Architecture Layer
- Latency target: no change.
- Availability target: an alarm within 10 minutes of a stop, and at once for a lost event.
- Scalability target: one more alarm for each partner.
- Security: the alarm topic takes messages from the same account only. No alarm or dashboard holds a payload or a secret. The stack makes no new role.
- Data privacy: log metrics count lines. The operator commands print event ids and types, and no customer data.
- Observability: this row.
- Cost boundary: about 12 alarms and 6 log metrics, near the free allowance of CloudWatch.

## Engineering Layer
- Stack: CloudFormation in YAML, TypeScript on Node 22, Vitest, Playwright, and `cfn-lint`. Database: none. No ORM. IaC: cloudformation. Build target: aws.
- `system.yaml` gains an email topic, log metric filters, alarms, and a dashboard. `partner.yaml` gains one alarm.
- The services keep their log lines. The filters match the fixed messages, and a test compares both.
- `docs/operations-guide.md` holds one section for each alarm, and the redrive steps. The AWS command `start-message-move-task` moves the events.
- The tracing package samples every request. It continues a trace only for a caller on the same host that came through no proxy. Any other caller gets a new trace with a link.
- The fake SQS queue moves an event to a dead-letter queue after the count from the template.
- Data ownership: no change.
- Dependency order: tracing, then the alarms, then the redrive proof, then the guide and docs.

## Component Paths
- src/aws-hosting/
- src/tracing/
- src/webhook-dispatcher/tests/
- src/webhook-dispatcher/docs/
- src/webhook-dispatcher/component.yml
- src/core-api/src/events/outbox-file.ts
- src/core-api/tests/unit/
- src/core-api/component.yml
- src/core-api/docs/
- src/partner-portal/docs/
- src/partner-receiver/docs/
- src/partner-bff/docs/
- src/partner-site/docs/
- docs/
- product.yml
- package.json
- package-lock.json

## Scope
- In:
  - The four stories above.
- Out: a deploy to AWS, a metrics SDK, and alarms for the failed deliveries of one partner.
- Deferred: a place for events that the dispatcher refuses, which row 29 holds.

## Assumptions
- The operator has an email address that takes AWS notices. Impact if wrong: nobody hears an alarm.

## Risks
- A metric name or dimension is wrong, so an alarm stays silent. Likelihood medium, impact high. The guide tells the operator to test the email and to check each alarm for data.
- A log message changes, so its filter matches nothing. Likelihood medium, impact high. A test compares each filter with the source.

## Dependencies
- Upstream: the templates (ADR-0061), the outbox (ADR-0048), and the dispatcher log lines (ADR-0041).
- Downstream: row 29 measures the limits that the alarms use.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2701 - trace-trust | ravintio-implement | One rule in the tracing package |
| REQ-2702 - alarms | ravintio-implement | Template resources and their tests |
| REQ-2703 - redrive | ravintio-implement | One guide and one system test |

## Repo Instructions
None

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 31 Dec 2026 @ 01:19 PM UTC

## Deviations

- The review showed that `core-api` logs a lasting outbox file fault once, so its alarm ended too early. `outbox-file.ts` now repeats the line each minute. The first design left the code of `core-api` alone.
