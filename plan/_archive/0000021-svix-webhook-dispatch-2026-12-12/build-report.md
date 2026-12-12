# Build report - 0000021-svix-webhook-dispatch

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 4299 | 257981 | 0 |
| P1 Plan | 0 | primary | 4 | 242 | 0 |
| P2 Implement | 6 | primary | 13 | 819 | 3 |
| P3 Validate and Accept | 1 | primary | 3 | 213 | 0 |
| P4 Ship | 0 | primary | 0 | 16 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000021-svix-webhook-dispatch

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 4299 | 257981 | 0 |
| P1 Plan | 0 | primary | 4 | 242 | 0 |
| P2 Implement | 6 | 3 cheaper, 3 primary | 13 | 819 | 3 |
| P3 Validate and Accept | 1 | primary | 3 | 213 | 0 |
| P4 Ship | 0 | primary | 0 | 16 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Phase notes

- The P0 time spans the gap between two sessions. P0 opened on 2026-12-09 and the next session resumed it at the self-check on 2026-12-12. The human added the improve-and-measure goal in between (ADR-0012).
- The P2 TDD agents ran on haiku, the tier each skill's `recommended_model` names. This is the first run to follow that field. The earlier runs used the primary tier.

## Parallelism

- P2 ran 3 batches from the concurrency plan. U1 and U2 each ran alone, because U2 needs the U1 workspace and both change `package-lock.json`.
- The U2 refactor ran in the background while the agent wrote the U3 fake and specs.
- Batch 3 ran U3-system-tests, U4-living-docs, and both improvement reviews beside each other.
- P3 ran the docs edit subagent beside the execution probes and the report writing.
- P0, P1, and P4 ran in sequence with no batches.

## Self-corrections

- P3 cycle 1: the Compose file published Svix on every Mac interface. Avoidable: yes, if the REQ-306 brief had named the bind address.

## Stops and rework

- Stops: none.
- Rework: REQ-302 (U2-dispatcher-core), the start and stop test stopped the loop before its second poll. Avoidable: yes. The contract named no stop timing for the test-writer.
- Rework: REQ-302 (U2-dispatcher-core), `prefer-const` failed on that same test after the agent's fix. Avoidable: yes, by running lint on the fix.
- Rework: REQ-302 (U2-dispatcher-core), a failed delete stopped the rest of the batch. Avoidable: yes. The improvement reviewer found it, and the contract named no delete failure.
- Rework: REQ-303 (U2-dispatcher-core), the one-at-a-time sender let the p95 grow with the application count. Avoidable: partly. The plan accepted R-007, but no test measured more than 2 applications.
- Rework: REQ-306 (U4-living-docs), the Compose port bind. See the self-correction above.

## Improvement suggestions

- P1: add a requirement criterion for each external failure of a loop step, such as a failed delete, whenever a requirement owns a polling loop.
- P1: when a requirement fans out per tenant, write an NFR at a tenant count above 2. Local Svix state grew across runs and exposed the gap.
- P2: give the haiku test-writer the timing contract for start and stop tests. Its one wrong test cost a rework.
- P3: name the bind address in any Compose or service brief that publishes a port.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 3 (REQ-302) | 2 | breach |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 1. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 2 | 0 |
| content | inline | 1 | 0 |
| content | primary | 1 | 0 |
| docs | cheaper | 1 | 1 |
| test | primary | 1 | 0 |
| unclassified | unclassified | 3 | 4 |
