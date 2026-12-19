# Build report - 0000024-adot-cloudwatch-tracing

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 6 | 400 | 0 |
| P1 Plan | 1 | primary | 14 | 874 | 0 |
| P2 Implement | 4 | primary | 61 | 3716 | 4 |
| P3 Validate and Accept | 2 | primary | 12 | 769 | 1 |
| P4 Ship | 0 | primary | 0 | 27 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Phase notes

- P0 pulled backlog entry 0000015 into the row and recorded a baseline of 493 unit and 66 system tests, all passing.
- One subagent wrote the P1 plan set and ADR-0026 to ADR-0028.
- P2 ran five units with four subagents. U2 and U3 ran in parallel in batch 2.
- P3 ran two subagents in one parallel batch: the docs edit pass and the security review.

## Parallelism

- P2 batch 2 ran U2 and U3 in parallel. U1, U4, and U5 each ran alone, as the concurrency plan sets.
- P3 ran the docs edit pass and the security review in parallel with the agent's own verification.
- P0, P1, and P4 ran no parallel batch.

## Self-corrections

- REQ-801 (P2): the shutdown flush logged a second warning, and a test read the in-memory exporter after shutdown cleared it. Avoidable. The SDK docs describe the exporter behaviour.
- REQ-803 (P2): the receiver and four tests imported OpenTelemetry packages that their manifests omit, against ADR-0026. Avoidable. The U3 brief should have named the `./testing` export.
- REQ-806 (P3): the security review found the guide mounted all of `~/.aws` and pulled the collector by tag. Avoidable. ADR-0028 should have named a single-profile hand-over and a digest pin.

## Improvement suggestions

- P1: an ADR that sets a credential boundary should name the narrowest hand-over and the image digest.
- P2: a unit brief that adds a shared package should list each export that tests need.
- P3: the verification checklist should start each service with every required setting. Two starts failed on a missing setting.

## Stops and rework

Stops: none.

- Rework: REQ-801 (U1). Shutdown warning and exporter clear on shutdown.
- Rework: REQ-803 (U3). OpenTelemetry imports outside the tracing package.
- Rework: REQ-806 (U5). P3 findings S-002 and S-003.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-801) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | inline | 1 | 0 |
| code | primary | 4 | 1 |
| docs | primary | 1 | 0 |
| unclassified | unclassified | 1 | 2 |
