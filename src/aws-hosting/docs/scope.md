# aws-hosting: scope

## In scope

- The three templates, for one AWS region.
- One task of each kind, and one stack for each partner.
- The local run of the task definitions.
- The secret maker.

## Out of scope

- A deploy from CI or a cloud session. Neither one has an AWS account.
- More than one task of `core-api` or the portal, which keep their state in memory.
- A private network with a NAT gateway (ADR-0061).
- The renewal of secrets on a schedule.

## Deferred

- Alarms, dashboards, and a redrive step (roadmap row 27).
