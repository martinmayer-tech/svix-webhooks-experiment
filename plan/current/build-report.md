## Phase notes

- P0 ran from 03:35 to 09:32 UTC. Its exchange lines carry 09:31 times, so most of the 357 minutes passed with no logged work.
- The P2 U2 test-writer and implementer ran on the cheaper tier. Every other unit ran on the primary tier.
- P3 started the Docker daemon in the session. Earlier runs had no daemon, so this run is the first to run the Mac guide steps under Compose.

## Parallelism

- P2 ran 4 batches. U1 and U2 each ran alone. U3 ran inline beside the U2 refactor, because the two shared no write target. U4, U5, and the improvement reviews ran in the last batch.
- P3 ran 2 batches. The security review subagent ran beside the clean clone suite. Later the docs edit subagent ran beside the second clean clone suite and the report writing.
- P0, P1, and P4 ran in sequence with no batches.

## Self-corrections

- P3 cycle 1: no test covered REQ-407. Avoidable: yes. P2 treated the guide as a docs unit with no test, and the semantic check needs one for each criterion.
- P3 cycle 2: the Mac guide failed when run. The run terminal lacked `SVIX_AUTH_TOKEN`, and Svix in Compose could not reach the host loopback. Avoidable: yes, by running the guide in P2.

## Stops and rework

- Stops: none.
- Rework: REQ-404 (U2-portal-core), a failed header write plus a failed rollback left a live endpoint with no auth. Avoidable: partly. The design named the rollback but not a failed rollback.
- Rework: REQ-405 (U2-portal-core), the page script tag gained `defer`, so the REQ-401 page assertion changed. Avoidable: yes. Two units asserted the same tag.
- Rework: REQ-404 (U2-portal-core), a URL with credentials passed the check. Avoidable: partly. The improvement review found it.
- Rework: REQ-404 (U2-portal-core), Svix refused more header names than the reserved list held. Avoidable: partly. Only a probe against the real server showed the full list.
- Rework: REQ-407 (U5-living-docs), the missing test. See the self-corrections above.
- Rework: REQ-407 (U5-living-docs), the guide that failed when run. See the self-corrections above.

## Improvement suggestions

- P1: give each doc requirement an executable check, such as a guide test, in its plan.
- P2: run each Mac guide step that needs no cloud account before the docs unit closes. Docker is available in the session.
- P3: start the Docker daemon at the phase start when the design names a Compose file.

## Inherited failures

Inherited failures: none.
