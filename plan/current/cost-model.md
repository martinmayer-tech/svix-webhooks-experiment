# Cost Model - Tracing through ADOT to CloudWatch

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Version:** 0.8.0

> The design sets no production scale. The estimate covers the Mac check only. CI and the cloud session export to a test sink and send nothing to AWS (ADR-0028).

## Summary

| Category | Estimated Monthly Cost | Notes |
|----------|----------------------|-------|
| Compute | $0 | The collector and the six services run on the Mac. In CI they run on the GitHub runner |
| Storage | $0 | X-Ray keeps traces for 30 days at no storage charge |
| Network / Egress | $0 | Span uploads to X-Ray are ingress, with no egress charge |
| Third-party Services | $0 | Traces fall inside the X-Ray free tier |
| **Total** | **$0** | |

## Compute Costs

| Component | Service | Instance / SKU | Quantity | Unit Cost | Monthly Cost | Scaling Trigger |
|-----------|---------|---------------|----------|-----------|-------------|----------------|
| ADOT collector | Docker container | the Mac, or the CI runner | 1 | $0 | $0 | none |
| Six services | local Node processes | the Mac, or the CI runner | 6 | $0 | $0 | none |

## Storage Costs

| Store | Service | Capacity | Unit Cost | Monthly Cost | Growth Rate |
|-------|---------|----------|-----------|-------------|------------|
| Trace segments | AWS X-Ray, shown in CloudWatch | under 1 MB a month | $0 | $0 | A few hundred spans per check. X-Ray drops them after 30 days |

## Network / Egress Costs

| Path | Volume | Unit Cost | Monthly Cost |
|------|--------|-----------|-------------|
| Collector to X-Ray | under 1 MB a month | $0 | $0 |

## Third-party Services

| Service | Purpose | Pricing Model | Estimated Usage | Monthly Cost |
|---------|---------|--------------|----------------|-------------|
| AWS X-Ray traces recorded | Span ingest from the `awsxray` exporter | First 100,000 traces a month free, then about $5 per million | Under 100 traces per check, a few checks a month | $0 |
| AWS X-Ray traces read | `get-trace-summaries`, `batch-get-traces`, and the console | First 1 million traces read or scanned a month free, then about $0.50 per million | Under 1,000 a month | $0 |
| Docker Hub | Collector image pull in CI | Free for public images, with a pull rate limit | One pull per CI job | $0 |

## Assumptions

1. The human runs the Mac check a few times a month, with under 10 product creates each time.
2. One product create yields 2 traces: the event trace and the delivery trace. Partner reads and page loads add under 20 more.
3. Prices follow the public AWS list price. The account does not enable CloudWatch Transaction Search, which bills spans by the gigabyte.
