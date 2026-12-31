---
title: "Verification Report - 0000069-failure-drills"
summary: "Every accepted write reached all 1,000 partners while each part stopped in turn."
---
# Verification Report - 0000069-failure-drills

## What ran

- The containers of `system.yaml` ran on a local Docker daemon, with real Svix, PostgreSQL 16, and Valkey 8.
- A drill registered 1,000 partners and wrote to `core-api` without a pause. It stopped each part while an event was half way through its partners.
- A second drill emptied Valkey, and then followed the replay steps of the operations guide.
- The unit and system tests ran in a clean clone.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2901 kept events | unit, system | verified | A refused event stayed on the queue and reached the dead-letter queue. The guide steps listed and deleted it |
| REQ-2902 true delivery | unit, system | verified | The drill repaired 3 to 8 events in each run. 19 returns of one event led to one resend |
| REQ-2903 archive | unit, system | verified on stand-ins | The replay sent the lost event and the lost retry to every partner. A delivered event got no second delivery |
| REQ-2904 drill | system | verified | 65 of 65 accepted writes reached 1,000 partners in the clean clone, with 37 repeats |
| REQ-2904 capacity | measurement | verified | `docs/capacity-guide.md` holds the numbers and the machine |

## More checks

- Before the change, the same drill reached every partner with 97 of 143 events.
- With the hub task limited to 0.5 vCPU, 149 of 149 accepted writes reached 300 partners.
- Svix opened up to 100 database connections before ADR-0070, and 50 after it.

## Not verifiable

- Any run on AWS. The archive, the replay, and the ElastiCache email use stand-ins or no test at all.
- The 11-hour wait for a lost retry. The drill moves the retry time in the database instead.
