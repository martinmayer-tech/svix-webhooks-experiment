# Capacity guide

The hosted system carries 1,000 partners with one endpoint each, at one product or category event every 5 seconds. The processor of the hub task sets this limit.

## Load

One delivery is one webhook to one partner. A product or category event makes one delivery for each partner. A customer or order event makes one delivery in all.

These numbers come from a cloud machine with 4 cores. It ran the containers of `system.yaml`, with Svix, PostgreSQL 16, and Valkey 8. The delay runs from the dispatch queue to the last partner.

| Hub task | Partners | Events a second | 95th percentile of the delay |
|----------|----------|-----------------|------------------------------|
| 0.5 vCPU, as in `system.yaml` | 100 | 1 | 0.6 s |
| 0.5 vCPU, as in `system.yaml` | 100 | 2.5 | 0.5 s |
| 0.5 vCPU, as in `system.yaml` | 1,000 | 0.2 | 5.5 s |
| 0.5 vCPU, as in `system.yaml` | 1,000 | 0.5 | 30 s, and growing |
| No limit | 1,000 | 1 | 1.7 s |
| No limit | 1,000 | 3 | 36 s, and growing |

So the hub task handles about 280 deliveries a second with 0.5 vCPU, and about 1,200 with no limit. Above the limit, the dispatch queue grows, and no event gets lost.

A replayed event takes about 5 seconds for 1,000 partners with 0.5 vCPU, and about 1 second with no limit.

## Raise the limit

1. In `system.yaml`, raise `Cpu` of the hub task from `512` to `1024` or `2048`. Set `Memory` to at least 2,048 MB for `1024`, and to 4,096 MB for `2048`.
2. [Deploy the template](operations-guide.md#deploy-an-edited-template).
3. Watch the hub processor and the database processor on the dashboard. If the database reaches its limit first, raise `DBInstanceClass`.

## What a stop does

A drill with 1,000 partners stopped each part in the middle of an event. Each write that got a 201 reached every partner. A second drill with 0.5 vCPU and 300 partners gave the same result.

| Part that stops | What partners see | What the operator does |
|-----------------|-------------------|------------------------|
| Hub task, with Svix, the dispatcher, and the portal | Late events. A few can come twice | Nothing |
| Svix database | Late events | Nothing, for a stop under 10 minutes. After that, [send the stuck events back](operations-guide.md#send-stuck-events-back) |
| `core-api` | A write during the stop fails. Accepted events come later | Nothing. Its records are gone after each start (ADR-0004) |
| Receiver of a partner | Its events come with the next try | Nothing, for a stop under 28 hours |
| Valkey | No events until the hub task starts again | [Start the hub task again, and replay the period](operations-guide.md#replay-a-period) |

A hub stop can delay an event by up to two minutes, because the dispatcher gives Svix a minute before it asks for a resend.

## What the numbers do not show

- Nobody has run this load on AWS. A task there can have slower cores, and a `db.t4g.micro` database slows down after a long load.
- Each receiver in the test answered at once. A slow receiver holds a Svix worker for up to 30 seconds.
- Svix writes about 0.6 MB of log for one event to 1,000 partners. Amazon CloudWatch charges for each GB.
- A partner with more than one endpoint counts once for each endpoint.
