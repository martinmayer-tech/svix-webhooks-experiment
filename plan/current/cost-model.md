# Cost Model - API events on Amazon EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Version:** 0.3.0

> The design sets no production scale. The estimate covers the Mac check only. CI and local runs use the fake and cost nothing.

## Summary

| Category | Estimated Monthly Cost | Notes |
|----------|----------------------|-------|
| Compute | $0 | One local Node process |
| Storage | $0 | In-memory outbox |
| Network / Egress | $0 | `PutEvents` requests under the free egress allowance |
| Third-party Services | under $0.01 | EventBridge custom events and a CloudWatch Logs target for the check |
| **Total** | **under $0.01** | |

## Compute Costs

| Component | Service | Instance / SKU | Quantity | Unit Cost | Monthly Cost | Scaling Trigger |
|-----------|---------|---------------|----------|-----------|-------------|----------------|
| core-api | local Node process | the Mac | 1 | $0 | $0 | none |

## Storage Costs

| Store | Service | Capacity | Unit Cost | Monthly Cost | Growth Rate |
|-------|---------|----------|-----------|-------------|------------|
| Event outbox | process memory | at most 10,000 events | $0 | $0 | none |

## Network / Egress Costs

| Path | Volume | Unit Cost | Monthly Cost |
|------|--------|-----------|-------------|
| `core-api` to EventBridge | under 1 MB a month | $0 | $0 |

## Third-party Services

| Service | Purpose | Pricing Model | Estimated Usage | Monthly Cost |
|---------|---------|--------------|----------------|-------------|
| Amazon EventBridge | Custom events on a custom bus | About $1.00 per million events, each 64 KB chunk counted as one | Under 1,000 events across Mac checks | under $0.01 |
| Amazon CloudWatch Logs | Rule target that shows the events in the Mac check | Per GB ingested and stored | Under 1 MB, deleted after the check | under $0.01 |

## Assumptions

1. The human runs the Mac check a few times a month, with about 11 to 100 events each time.
2. Each event `Detail` stays under 64 KB, so each counts as one event. A 100-line order is about 20 KB.
3. Prices follow the public AWS list price. The guide deletes the bus and log group after each check.
