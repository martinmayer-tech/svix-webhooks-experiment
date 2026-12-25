# Design - 0000049-test-round-3

## Feature
- Problem: round 3 of the test rounds found eleven edge-case bugs in four components. An operator loses events without a log line, and a partner meets portal views that differ from Svix.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside twelve archives.
- Feature ID: 0000049-test-round-3
- Version: 0.12.0, a minor bump from 0.11.0. `core-api`, `partner-portal`, `partner-receiver`, and `partner-bff` move to 0.12.0. The `max-component-version` policy then derives 0.12.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I see every lost event in the log, and each event carries its write time.
  - US-002: As a partner, I get a clear error and a portal view that matches what Svix sends.
  - US-003: As an operator, I see a named error for a bad signing secret, and the receiver refuses an odd timestamp.
  - US-004: As an operator, I see a named error for a bad receiver URL, and the summary replies match the contract.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no database besides Svix's. No contract gains a field.
- Integrations: EventBridge `PutEvents` from `core-api`, and the Svix application and endpoint calls from the portal.

## Architecture Layer
- Latency target: `core-api` read p95 stays under 100 ms, as NFR-001 sets.
- Availability target: not constrained. A bad secret or URL now stops the start instead of failing later.
- Scalability target: not constrained.
- Security:
  - Auth: no change.
  - The receiver refuses an odd timestamp before its repeat check, as ADR-0031 does for `svix-id`.
  - Start-up errors name the variable and never echo a secret.
  - Data class: no change.
- Data privacy: no change.
- Observability: a timed-out close logs the count of every dropped event. A failed undo in the portal logs its step.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22 with Fastify 5, as ADR-0002 sets. No new dependency. No database, ORM, or IaC. Build target: local.
- Fixes by component:
  - `core-api`:
    - A1: the living outbox docs say a retried entry may arrive after later entries. EventBridge keeps no order. ADR-0035 refines ADR-0010, and the archived REQ-1102 stays as it is.
    - A2: `close()` logs the aborted batch with the queue, so the drop count covers every event.
    - A3: each event takes its record's write time. Create uses `createdAt`, update uses `updatedAt`, and delete uses the delete time.
  - `partner-portal`:
    - B1: the API key header check refuses nine names Svix refuses and the `x-amzn-` prefix. Together they cover the 11 probed names.
    - B2: an auth change writes the metadata first, then the headers. A failed header write puts the old metadata back (ADR-0036).
    - B3: a failed metadata step in onboarding deletes the new Svix application.
    - B4: `GET /v1/event-types` lists 502 in `openapi.yaml`.
  - `partner-receiver`:
    - C1: the settings check decodes the signing secret body and refuses one that is not valid base64.
    - C2: `POST /webhooks` answers 400 for a `svix-timestamp` outside `^[0-9]{1,12}$`, after the signature check.
  - `partner-bff`:
    - C3: the settings check refuses a `RECEIVER_URL` with a user part.
    - C4: a receiver 400 on the summary call returns 502, as the contract lists.
- Tests: one failing Vitest test per bug, written before the fix. A1 gets a docs test that reads the living `core-api` data contract.
- Dependency order: none between the four components. Each fix is local.
- Data ownership: no change.

## Component Paths
- src/core-api/
- src/partner-portal/
- src/partner-receiver/
- src/partner-bff/
- src/README.md
- docs/
- product.yml
- package-lock.json

## Scope
- In: the eleven fixes, a failing test for each, and the docs that describe the changed behaviour.
- Out: the hardening backlog entries, the 0000039 measurement, and new features.
- Deferred: nothing deferred.

## Assumptions
- Svix v1.105 refuses the 11 header names that the probe found, and no others in common use. Impact if wrong: another name still gets 502.
- A Svix call that undoes a failed step succeeds. Impact if wrong: the portal logs the failed undo and returns 502.

## Risks
- Strict secret decoding refuses a secret that Svix accepts. Likelihood low, impact medium. The check uses the same decoder as the Svix SDK.
- A strict timestamp check refuses a real Svix delivery. Likelihood low, impact medium. Svix sends whole seconds as digits.
- Event times now repeat for writes in the same millisecond. Likelihood medium, impact low. The contract never promised unique times.

## Dependencies
- Upstream: rows 1 to 12 and their services.
- Downstream: rounds 4 and 5 probe again from this state.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-1301 - core-api-event-outbox | ravintio-implement | A close log fix, event times, and a docs fix |
| REQ-1302 - portal-svix-consistency | ravintio-implement | Header names, two undo steps, and a contract status |
| REQ-1303 - receiver-input-checks | ravintio-implement | A secret check at start-up and a timestamp pattern |
| REQ-1304 - bff-settings-and-summary | ravintio-implement | A URL check at start-up and one status mapping |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 25 DEC 2026 @ 02:20 AM UTC
