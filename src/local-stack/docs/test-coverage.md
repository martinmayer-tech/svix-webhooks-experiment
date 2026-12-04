# local-stack: Test coverage

Last updated: 0000002-platform-skeleton

| Test | Requirement | Covers |
|------|-------------|--------|
| `tests/ensure-env.test.ts` | REQ-003 AC-1, AC-2 | Secret fill, kept values, kept `.env`, missing and oversized template |
| `tests/product-manifest.test.ts` | REQ-002 AC-1, AC-2 | Product id and component list |
| CI job `stack` and a local run of `npm run stack:up` | REQ-003 AC-3 | Every service healthy within 120 seconds |
