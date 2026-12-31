# Design - 0000069-failure-drills

## Feature
- Problem: a stop of Svix, its database, or its queue store under load loses events, and nothing shows it. The dispatcher also deletes an event that it refuses.
- Adoption mode: standard-iterative. Signal: eleven components in `src/` beside the archives.
- Feature ID: 0000069-failure-drills
- Version: 0.28.0, a minor bump from 0.27.0. Each changed component moves to 0.28.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I find each event that the dispatcher refuses, so that I can repair the cause and send it on.
  - US-002: As a partner, I get each event even when Svix stops in the middle of it.
  - US-003: As an operator, I send the events of a period again after the queue store fails.
  - US-004: As an operator, I know what the system carries and what each stop does.
- Acceptance criteria confirmed: 3 (AC-1 to AC-3 in `feature-brief.md`)
- Constraints: at least once, with the same `svix-id` for a repeat.
- Integrations: the EventBridge archive and replay.

## Architecture Layer
- Latency target: no extra call on the normal path. A 409 costs two or three reads for that partner.
- Availability target: one task of each kind, as before. A stop delays events and loses none.
- Scalability target: 1,000 partners with one endpoint each.
- Security: the archive sits in the account, with the encryption of AWS. No new role for a service.
- Data privacy: the archive holds customer names and emails for 14 days, as the dead-letter queue does.
- Observability: one log line for each repaired event. The failed-events alarm covers kept events.
- Cost boundary: the archive bills by the gigabyte. No new node.

## Engineering Layer
- Stack: TypeScript on Node 22, Vitest, and Playwright. Database: none. No ORM. IaC: CloudFormation. Build target: the dispatcher image.
- `consumer.ts` deletes a message only when each partner that should get the event has it in Svix.
- `sender.ts` asks a new `repair.ts` about each 409. It answers "done" or "not yet".
- `repair.ts` reads the endpoints of the application and the state of the message at each one. It resends a message with no try after a minute, or whose next try is over 5 minutes late.
- `system.yaml` gains one `AWS::Events::Archive` and the output with its ARN.
- The drill is a system spec in `src/aws-hosting/`, with a stand-in for the receivers of 1,000 partners.
- Data ownership: Svix keeps the messages. The dispatcher calls its API only.
- Dependency order: kept events, then the repair, then the archive, then the drill and docs.

## Component Paths
- src/webhook-dispatcher/
- src/aws-hosting/
- src/end-to-end/
- src/partner-portal/
- src/service-images/
- docs/
- .github/workflows/ci.yml
- product.yml
- package.json
- package-lock.json

## Scope
- In:
  - The four stories above.
- Out: a second Valkey node, a second hub task, and a load test on AWS.
- Deferred: none.

## Assumptions
- The cloud machine is larger than the AWS tasks. Impact if wrong: the capacity on AWS is lower, so the docs name the machine.

## Risks
- The repair resends a message that still waits in a slow queue. Likelihood medium, impact low. The partner gets a repeat with the same `svix-id`.
- A resend that the partner refuses gets no automatic try. Likelihood low, impact medium. The delivery log shows the failure, and the partner can replay it.

## Dependencies
- Upstream: the redrive steps (ADR-0065), the queue store (ADR-0063), and the dispatcher (ADR-0049).
- Downstream: none.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2901 - kept-events | ravintio-implement | One rule in the consumer |
| REQ-2902 - true-delivery | ravintio-implement | One module and its calls |
| REQ-2903 - archive | ravintio-implement | One resource and the guide steps |
| REQ-2904 - drill | ravintio-implement | One system spec and the capacity docs |

## Repo Instructions
None

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 31 Dec 2026 @ 03:03 PM UTC

## Deviations

- The dispatcher gives Svix a minute for a first try, not 30 seconds. A late retry gets 5 minutes, because a refused resend ends the automatic tries.
- The dispatcher remembers each resend for 30 minutes, so a slow Svix does not get the same event many times.
- A `stopped-queue` alarm joins the template. After Valkey comes back empty, Svix sends nothing until it starts again.
- The replay steps start the hub task again first, for the same reason.
- Svix opens at most 50 database connections (ADR-0070).
- The CI job gets 25 minutes, because the drills add about 6.
