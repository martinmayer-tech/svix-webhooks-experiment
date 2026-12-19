# core-api: scope

## In scope

- Products, categories, customers, and orders.
- Pagination, and list filters by `categoryId` and `customerId`.
- Request validation.
- Referential checks and the order status machine.
- API key auth.
- One event per successful write, the in-memory outbox, the drainer, and the publisher settings.
- A fake EventBridge endpoint for the system tests.
- Tracing through the `tracing` package, with the `TraceHeader` on each `PutEvents` entry.

## Out of scope

- Svix and the dispatcher, which roadmap row 4 adds.
- A durable outbox that survives a restart.
- EventBridge rules, targets, the schema registry, and infrastructure as code for the bus.
- Metrics and log export to CloudWatch.
- Payments, stock levels, and nested categories.
- Order delete. Cancel takes its place.
