# aws-hosting: scope

## In scope

- The three templates, for one AWS region.
- One task of each kind, and one stack for each partner.
- The local run of the task definitions.
- The secret maker.
- The alarms, the dashboard, the redrive steps, and the replay steps.
- The failure drills with 1,000 partners.

## Out of scope

- A deploy from CI or a cloud session. Neither one has an AWS account.
- More than one task of `core-api` or the portal, which keep their state in memory.
- A private network with a NAT gateway (ADR-0061).
- The renewal of secrets on a schedule.
- An alarm for the failed deliveries of one partner. The portal shows those (ADR-0055).

## Deferred

- None.
