# Cost Model - Svix webhook dispatch from EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Version:** 0.4.0

> The design sets no production scale. The estimate covers the Mac check only. CI and local runs use the fake and the open-source Svix server, and cost nothing.

## Summary

| Category | Estimated Monthly Cost | Notes |
|----------|----------------------|-------|
| Compute | $0 | The dispatcher, Svix server, and PostgreSQL run on the Mac |
| Storage | $0 | Svix PostgreSQL on the Mac disk |
| Network / Egress | $0 | SQS requests under the free egress allowance |
| Third-party Services | $0 | SQS requests fall inside the free tier |
| **Total** | **$0** | |

## Compute Costs

| Component | Service | Instance / SKU | Quantity | Unit Cost | Monthly Cost | Scaling Trigger |
|-----------|---------|---------------|----------|-----------|-------------|----------------|
| webhook-dispatcher | local Node process | the Mac | 1 | $0 | $0 | none |
| Svix server | Docker container | the Mac | 1 | $0 | $0 | none |

## Storage Costs

| Store | Service | Capacity | Unit Cost | Monthly Cost | Growth Rate |
|-------|---------|----------|-----------|-------------|------------|
| Svix PostgreSQL | Docker volume | under 100 MB | $0 | $0 | Grows with messages until Svix expires payloads |

## Network / Egress Costs

| Path | Volume | Unit Cost | Monthly Cost |
|------|--------|-----------|-------------|
| SQS to the dispatcher | under 1 MB a month | $0 | $0 |

## Third-party Services

| Service | Purpose | Pricing Model | Estimated Usage | Monthly Cost |
|---------|---------|--------------|----------------|-------------|
| Amazon SQS | Dispatch queue and dead-letter queue | First 1 million requests a month free, then about $0.40 per million | One long poll per 20 s while the check runs, under 10,000 requests | $0 |
| Amazon EventBridge | Rule that targets the queue | No charge for rules on custom events. 0000020 already counts the events | Under 1,000 events | $0 |

## Assumptions

1. The human runs the Mac check a few times a month, for under 1 hour each time.
2. An idle long poll makes 180 requests an hour.
3. Prices follow the public AWS list price. The guide deletes both queues and the rule after each check.
