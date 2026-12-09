# Build report - 0000020-eventbridge-api-events

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (s) | Parallel batches |
|-------|--------|------------|----------------|------------------|
| P0 Discovery | 0 | primary | 116 | 0 |
| P1 Plan | 0 | primary | 53888 | 0 |
| P2 Implement | 9 | primary | 1270 | 3 |
| P3 Validate and Accept | 1 | primary | 249 | 0 |
| P4 Ship | 0 | primary | 16 | 0 |

- The P1 time spans the gap between two sessions. P1 opened at 05:49 UTC, and the next session resumed it at 20:43 UTC.
- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.
- The P2 block counts 9 agents. The improvement reviewer ran as a tenth dispatch with no `Done:` line of its own.

## Parallelism

- P2 ran 3 batches from the concurrency plan. U1 and U2 each ran alone, because U2 imports U1 and both change `package-lock.json`.
- Batch 3 ran U3-system-tests, U4-living-docs, and the improvement reviewer as parallel subagents.
- Each U1 and U2 track ran its test-writer, implementer, and refactor in sequence, because each step needs the last.
- P3 ran the docs edit subagent beside the verification probe and the report writing.
- P0, P1, and P4 ran in sequence with no batches.

## Self-corrections

- P2 rework on REQ-003: `close()` let Node exit before its final drain during an outage. Avoidable: yes, if the REQ-003 tests had covered a close during an outage. The improvement reviewer found it.
- P3 verify cycle 1: the probe script set the API key in a background subshell, so `core-api` exited on start. Avoidable: yes.
- P3 verify cycle 2: the probe sent a JSON content type on bodiless deletes, and a stale server held the port. Avoidable: yes. Backlog 0000033 records the 400 behaviour.

## Stops and rework

- Blocked: `build-log-check` check 10 counts pack commit 1806eef as P2 work. The human chose to ship with the finding logged. Backlog 0000038 holds the fix.
- Rework: REQ-003 (U2-core-api-events), the close-time exit above.

## Improvement suggestions

- P1: write an acceptance criterion for shutdown behaviour whenever a requirement owns a background loop.
- P1: check each fixture count in a requirement against the referential rules. REQ-006 first said 11 events, and the Mac check needs 12.
- P2: brief the implementer on SDK defaults that clash with an ADR. The SDK's own retries hid failures until the refactor set `maxAttempts: 1`.
- P3: write the verification probe as a script file from the start, and stop servers by name.

## Inherited failures

Inherited failures: none.

## Known check findings

- `build-log-check` check 10 reports that the P2 start is later than commit 1806eef. That commit is the human's out-of-phase pack update. The human accepted the finding. Backlog 0000038 tracks it.
- `pack-tests` fails in this repo on 4 pack self-tests, as on PR 3 and PR 4. Backlog 0000030 tracks it, and North Star owns the fix.
